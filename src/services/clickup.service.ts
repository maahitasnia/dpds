import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';

export class ClickUpService {
  private cu = axios.create({
    baseURL: 'https://api.clickup.com/api/v2',
    headers: { 
      Authorization: process.env.CLICKUP_TOKEN! 
    }
  });

  // Get a single task
  async getTask(taskId: string): Promise<any> {
    const { data } = await this.cu.get(`/task/${taskId}`);
    return data;
  }

  // ========== UPDATED: Better status update with multiple fallbacks ==========
  async updateTaskStatus(taskId: string, targetStatus: string) {
    try {
        console.log(`📝 Attempting to update ClickUp task ${taskId}`);
        
        // First, get the task to see current status
        const taskData = await this.getTask(taskId);
        const currentStatus = taskData.status?.status;
        
        // If it's already complete/closed, return early
        if (currentStatus === 'complete' || currentStatus === 'closed') {
            console.log(`✅ Task already ${currentStatus}, skipping update`);
            return taskData;
        }
        
        // ===== STRATEGY 1: Try status ID from env =====
        const statusId = process.env.CLICKUP_COMPLETE_STATUS_ID;
        
        if (statusId) {
            try {
                const { data } = await this.cu.put(`/task/${taskId}`, {
                    status: statusId  // STATUS ID, not name
                });
                console.log(`✅ Task updated with status ID: ${statusId}`);
                return data;
            } catch (error: any) {
                console.log(`❌ Status ID update failed: ${error.message}`);
            }
        }
        
        // ===== STRATEGY 2: Try common status names =====
        const statusAttempts = ['complete', 'closed', 'done', 'approved', 'resolved'];
        
        for (const statusName of statusAttempts) {
            try {
                const { data } = await this.cu.put(`/task/${taskId}`, {
                    status: statusName
                });
                console.log(`✅ Task marked as "${statusName}"`);
                return data;
            } catch (attemptError: any) {
                console.log(`⚠️ "${statusName}" failed, trying next...`);
                continue;
            }
        }
        
        // ===== STRATEGY 3: Try custom field =====
        const completionFieldId = process.env.CLICKUP_COMPLETION_FIELD_ID;
        if (completionFieldId) {
            try {
                const { data } = await this.cu.put(`/task/${taskId}`, {
                    custom_fields: [
                        {
                            id: completionFieldId,
                            value: "Completed"
                        }
                    ]
                });
                console.log(`✅ Task marked complete via custom field`);
                return data;
            } catch (error: any) {
                console.log(`❌ Custom field update failed: ${error.message}`);
            }
        }
        
        // ===== STRATEGY 4: Add completion comment (fallback) =====
        try {
            await this.addTaskComment(taskId, `✅ Task completed via Employee Portal on ${new Date().toLocaleDateString()}`);
            console.log(`✅ Added completion comment as fallback`);
            return { success: true, message: 'Completion comment added' };
        } catch (error: any) {
            console.log(`❌ Could not add comment: ${error.message}`);
        }
        
        console.log('⚠️ All update attempts failed, but submission will continue');
        return null;
        
    } catch (error: any) {
        console.error(`❌ Fatal error in updateTaskStatus:`, error.message);
        console.error('Stack trace:', error.stack);
        // Don't throw - let submission continue
        return null;
    }
  }

  // Cache clearing
  clearAllCache() {
    this.cache = {
      regularTasks: null,
      projectTasks: null,
      regularAnnouncements: null,
      projectNotices: null,
      timestamp: 0
    };
    console.log('🗑️ All cache cleared');
  }

  // Public method to clear cache (for API endpoints)
  clearCache() {
    this.clearAllCache();
  }

  // Cache structure
  private cache = {
    regularTasks: null as any,
    projectTasks: null as any,
    regularAnnouncements: null as any,
    projectNotices: null as any,
    timestamp: 0
  };
  
  private readonly CACHE_DURATION = 2 * 60 * 1000; // 2 minutes for regular tasks
  private readonly PROJECT_CACHE_DURATION = 30 * 1000; // 30 seconds for project tasks (faster updates)
  private readonly NOTICES_CACHE_DURATION = 1 * 60 * 1000; // 1 minute for notices (reduced for faster updates)

  // Helper: Get tasks from cache or API (pending + ALL completed)
  // OPTIMIZED: Parallel API calls for 2x speed improvement
  private async getCachedTasks(listId: string, cacheKey: 'regularTasks' | 'projectTasks' | 'regularAnnouncements' | 'projectNotices') {
    const now = Date.now();
    
    // Determine cache duration based on task type
    let cacheDuration: number;
    if (cacheKey === 'projectTasks') {
      cacheDuration = this.PROJECT_CACHE_DURATION; // 30 seconds for project tasks
    } else {
      cacheDuration = this.CACHE_DURATION; // 2 minutes for regular tasks
    }
    
    // Return cached data if fresh (with different cache durations per type)
    if (this.cache[cacheKey] && (now - this.cache.timestamp < cacheDuration)) {
      console.log(`📦 Using cached ${cacheKey} (age: ${Math.round((now - this.cache.timestamp) / 1000)}s, max: ${cacheDuration/1000}s)`);
      return this.cache[cacheKey];
    }
    
    // Fetch fresh data - get both pending and completed tasks IN PARALLEL
    console.log(`🔄 Fetching fresh ${cacheKey} from ClickUp (parallel) - cache expired after ${cacheDuration/1000}s`);
    console.time(`⏱️ ClickUp API: ${cacheKey}`);
    
    // OPTIMIZATION: Fetch both API calls in parallel instead of sequential
    const [pendingResponse, completedResponse] = await Promise.all([
      // Fetch pending tasks
      this.cu.get(`/list/${listId}/task`, {
        params: { include_closed: false, page: 0 }
      }),
      // Fetch completed tasks (ALL completed, not filtered by month)
      this.cu.get(`/list/${listId}/task`, {
        params: { include_closed: true, statuses: ['complete', 'closed'], page: 0 }
      })
    ]);
    
    console.timeEnd(`⏱️ ClickUp API: ${cacheKey}`);
    
    const pendingData = pendingResponse.data;
    const completedData = completedResponse.data;
    
    // Get ALL completed tasks (no month filtering)
    const allCompletedTasks = completedData.tasks || [];
    
    // Combine pending tasks with ALL completed tasks
    const combinedTasks = [
      ...(pendingData.tasks || []),
      ...allCompletedTasks
    ];
    
    const combinedData = {
      ...pendingData,
      tasks: combinedTasks
    };
    
    console.log(`📊 Fetched: ${pendingData.tasks?.length || 0} pending + ${allCompletedTasks.length} completed (all time)`);
    
    // Update cache
    this.cache[cacheKey] = combinedData;
    this.cache.timestamp = now;
    
    return combinedData;
  }


  // REGULAR TASKS - With employee filtering
  async getRegularTasks(userEmployeeId: string) {
    const listId = process.env.CLICKUP_REGULAR_TASKS_LIST_ID!;
    
    console.log(`\n🔍 Fetching tasks for employee: ${userEmployeeId}`);
    
    // Get ALL tasks (cached)
    const allTasks = await this.getCachedTasks(listId, 'regularTasks');
    console.log(`📊 Total tasks in list: ${allTasks.tasks?.length || 0}`);
    
    // Filter by employee tag
    const employeeTasks = allTasks.tasks?.filter((task: any) => {
      const taskTags = task.tags?.map((t: any) => t.name) || [];
      const hasEmployeeTag = taskTags.includes(userEmployeeId);
      
      // Debug logging
      if (taskTags.length > 0) {
        console.log(`  "${task.name}" → Tags: [${taskTags.join(', ')}] ${hasEmployeeTag ? '✅' : '❌'}`);
      }
      
      return hasEmployeeTag;
    }) || [];
    
    console.log(`✅ ${employeeTasks.length} tasks for ${userEmployeeId}`);
    
    return { 
      ...allTasks, 
      tasks: employeeTasks 
    };
  }

  // PROJECT TASKS - Same pattern
  async getProjectTasks(userEmployeeId: string) {
    const listId = process.env.CLICKUP_PROJECT_TASKS_LIST_ID!;
    
    const allTasks = await this.getCachedTasks(listId, 'projectTasks');
    
    const employeeTasks = allTasks.tasks?.filter((task: any) => {
      const taskTags = task.tags?.map((t: any) => t.name) || [];
      return taskTags.includes(userEmployeeId);
    }) || [];
    
    return { 
      ...allTasks, 
      tasks: employeeTasks 
    };
  }

  // Announcements (no filtering needed - everyone sees all)
  // Optimized: Only fetch open tasks (no completed needed for notices)
  async getRegularAnnouncements() {
    const listId = process.env.CLICKUP_REGULAR_ANNOUNCEMENTS_LIST_ID!;
    return await this.getCachedNotices(listId, 'regularAnnouncements');
  }

  async getProjectNotices() {
    const listId = process.env.CLICKUP_PROJECT_NOTICES_LIST_ID!;
    return await this.getCachedNotices(listId, 'projectNotices');
  }

  // Optimized cache method for notices/announcements (only open tasks, no completed)
  private async getCachedNotices(listId: string, cacheKey: 'regularAnnouncements' | 'projectNotices') {
    const now = Date.now();
    
    // Return cached data if fresh (using longer cache duration for notices)
    if (this.cache[cacheKey] && (now - this.cache.timestamp < this.NOTICES_CACHE_DURATION)) {
      console.log(`📦 Using cached ${cacheKey} (age: ${Math.round((now - this.cache.timestamp) / 1000)}s)`);
      return this.cache[cacheKey];
    }
    
    // Fetch fresh data - ONLY open tasks (no completed needed for notices)
    console.log(`🔄 Fetching fresh ${cacheKey} from ClickUp (open only)`);
    console.time(`⏱️ ClickUp API: ${cacheKey}`);
    
    const { data } = await this.cu.get(`/list/${listId}/task`, {
      params: { include_closed: false, page: 0 }
    });
    
    console.timeEnd(`⏱️ ClickUp API: ${cacheKey}`);
    console.log(`📊 Fetched: ${data.tasks?.length || 0} open notices`);
    
    // Update cache
    this.cache[cacheKey] = data;
    this.cache.timestamp = now;
    
    return data;
  }

  // Comments methods
  async getTaskComments(taskId: string) {
    const { data } = await this.cu.get(`/task/${taskId}/comment`);
    return data;
  }

  async addTaskComment(taskId: string, commentText: string) {
    const { data } = await this.cu.post(`/task/${taskId}/comment`, {
      comment_text: commentText,
      notify_all: true
    });
    return data;
  }

  // Attach file to ClickUp task
  async attachFileToTask(taskId: string, filePath: string, fileName: string) {
    try {
      console.log(`📎 Attaching file to ClickUp task ${taskId}`);
      console.log(`   File: ${fileName}`);
      console.log(`   Path: ${filePath}`);

      // Create form data with file stream
      const formData = new FormData();
      const fileStream = fs.createReadStream(filePath);
      formData.append('attachment', fileStream, fileName);

      // Send to ClickUp API
      const { data } = await axios.post(
        `https://api.clickup.com/api/v2/task/${taskId}/attachment`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            Authorization: process.env.CLICKUP_TOKEN!
          }
        }
      );

      console.log(`✅ File attached successfully to ClickUp task`);
      return data;
    } catch (error: any) {
      console.error(`❌ Failed to attach file to ClickUp:`, error.message);
      throw error;
    }
  }

  // Add fallback comment with file metadata when attachment fails
  async addFileMetadataComment(taskId: string, fileName: string, fileSize: number, filePath: string) {
    try {
      console.log(`📝 Adding fallback comment with file metadata to task ${taskId}`);
      
      const submissionTime = new Date().toLocaleString();
      const fileSizeKB = (fileSize / 1024).toFixed(2);
      
      const commentText = `📎 **File Submission**\n\n` +
        `⚠️ File could not be attached automatically. Please contact the administrator to retrieve the file.\n\n` +
        `**File Details:**\n` +
        `• File Name: ${fileName}\n` +
        `• File Size: ${fileSizeKB} KB\n` +
        `• Submission Time: ${submissionTime}\n` +
        `• Server Path: ${filePath}\n\n` +
        `**Action Required:** Administrator should retrieve this file from the server.`;
      
      await this.addTaskComment(taskId, commentText);
      console.log(`✅ Fallback comment added successfully`);
    } catch (error: any) {
      console.error(`❌ Failed to add fallback comment:`, error.message);
      throw error;
    }
  }

  // Add submission details (title and description) as a comment to ClickUp
  async addSubmissionComment(
    taskId: string, 
    userName: string, 
    title: string, 
    description: string, 
    fileName: string,
    points: number,
    isLate: boolean
  ) {
    try {
      console.log(`📝 Adding submission details comment to task ${taskId}`);
      
      const submissionTime = new Date().toLocaleString();
      const statusEmoji = isLate ? '⏰' : '✅';
      const statusText = isLate ? 'LATE SUBMISSION (0 points)' : `ON TIME (+${points} points)`;
      
      const commentText = `${statusEmoji} **Task Submission by ${userName}**\n\n` +
        `**Submission Title:** ${title}\n\n` +
        `**Description:**\n${description}\n\n` +
        `**File Attached:** ${fileName}\n` +
        `**Submitted:** ${submissionTime}\n` +
        `**Status:** ${statusText}`;
      
      await this.addTaskComment(taskId, commentText);
      console.log(`✅ Submission details comment added successfully`);
    } catch (error: any) {
      console.error(`❌ Failed to add submission comment:`, error.message);
      throw error;
    }
  }
}

export const clickupService = new ClickUpService();