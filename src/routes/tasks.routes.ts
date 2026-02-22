import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { clickupService } from '../services/clickup.service';
import { prisma } from '../db/prisma';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import axios from 'axios';

const router = Router();

// Configure file upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf|doc|docx|txt/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Only images, PDFs, and documents are allowed'));
    }
  }
});

// ========== REGULAR TASKS ROUTE ==========
router.get('/regular', requireAuth, async (req, res) => {
  try {
    console.time('⏱️ Regular tasks fetch');
    const userId = (req as any).user.uid;
    console.log(`\n👤 [REGULAR TASKS] User ${userId} fetching tasks`);
    
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { employeeId: true, name: true }
    });
    
    if (!user?.employeeId) {
      console.error('❌ No employeeId found for user');
      console.timeEnd('⏱️ Regular tasks fetch');
      return res.status(404).json({ error: 'Employee ID not found' });
    }
    
    console.log(`🔍 Looking for tasks tagged with: "${user.employeeId}"`);
    const tasks = await clickupService.getRegularTasks(user.employeeId);
    
    console.log(`✅ Found ${tasks.tasks?.length || 0} tasks\n`);
    console.timeEnd('⏱️ Regular tasks fetch');
    res.json(tasks);
    
  } catch (error: any) {
    console.error('❌ Error in /regular:', error.message);
    console.error('Stack:', error.stack);
    console.timeEnd('⏱️ Regular tasks fetch');
    res.status(500).json({ 
      error: 'Failed to fetch tasks',
      details: error.message 
    });
  }
});

// ========== PROJECT TASKS ROUTE ==========
router.get('/project', requireAuth, async (req, res) => {
  try {
    console.time('⏱️ Project tasks fetch');
    const userId = (req as any).user.uid;
    console.log(`\n👤 [PROJECT TASKS] User ${userId} fetching tasks`);
    
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { employeeId: true, name: true, role: true }
    });
    
    if (!user?.employeeId) {
      console.error('❌ No employeeId found for user');
      console.timeEnd('⏱️ Project tasks fetch');
      return res.status(404).json({ error: 'Employee ID not found' });
    }
    
    // Verify user is PROJECT role
    if (user.role !== 'PROJECT') {
      console.error('❌ User is not PROJECT role:', user.role);
      console.timeEnd('⏱️ Project tasks fetch');
      return res.status(403).json({ error: 'Access denied. PROJECT role required.' });
    }
    
    console.log(`🔍 Looking for PROJECT tasks tagged with: "${user.employeeId}"`);
    const tasks = await clickupService.getProjectTasks(user.employeeId);
    
    console.log(`✅ Found ${tasks.tasks?.length || 0} PROJECT tasks\n`);
    console.timeEnd('⏱️ Project tasks fetch');
    res.json(tasks);
    
  } catch (error: any) {
    console.error('❌ Error in /project:', error.message);
    console.error('Stack:', error.stack);
    console.timeEnd('⏱️ Project tasks fetch');
    res.status(500).json({ 
      error: 'Failed to fetch PROJECT tasks',
      details: error.message 
    });
  }
});

// ========== TASK COMPLETION ENDPOINT ==========
router.post('/:taskId/complete', requireAuth, upload.single('file'), async (req, res) => {
    console.log('\n🎯 === TASK COMPLETION START ===');
    
    try {
        const { taskId } = req.params;
        const userId = (req as any).user.uid;
        const file = req.file;
        
        // Extract title and description from form data
        const submissionTitle = req.body.title?.trim() || '';
        const submissionDescription = req.body.description?.trim() || '';
        
        console.log('Task ID:', taskId);
        console.log('User ID:', userId);
        console.log('File:', file?.originalname || 'No file');
        console.log('Title:', submissionTitle);
        console.log('Description:', submissionDescription);
        
        if (!file) {
            return res.status(400).json({ 
                success: false,
                error: 'Please attach a file' 
            });
        }
        
        // Get user
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { employeeId: true, name: true, points: true }
        });
        
        if (!user) {
            if (file.path && fs.existsSync(file.path)) {
                fs.unlinkSync(file.path);
            }
            return res.status(404).json({ 
                success: false,
                error: 'User not found' 
            });
        }
        
        console.log('User:', user.employeeId, '(', user.name, ')');
        
        // Step 1: Update ClickUp (with better error handling)
        console.log('\n🔄 Step 1: Updating ClickUp...');
        let clickupUpdated = false;
        try {
            await clickupService.updateTaskStatus(taskId, 'complete');
            clickupUpdated = true;
            console.log(`✅ ClickUp update attempted`);
        } catch (clickupError: any) {
            console.warn('⚠️ ClickUp update error (non-critical):', clickupError.message);
            // Continue anyway - we still want to save submission
        }
        
        // Step 2: Calculate points
        console.log('🔄 Step 2: Calculating points...');
        let points = 25;
        let isLate = false;
        
        try {
            const taskDetails = await clickupService.getTask(taskId);
            
            if (taskDetails?.priority?.id) {
                const priorityId = taskDetails.priority.id.toString();
                const priorityPoints: Record<string, number> = {
                    '1': 50, '2': 40, '3': 30, '4': 20
                };
                points = priorityPoints[priorityId] || 25;
                console.log(`📊 Priority ${priorityId} → ${points} points`);
            }
            
            if (taskDetails?.due_date) {
                const dueDate = new Date(parseInt(taskDetails.due_date));
                isLate = new Date() > dueDate;
                if (isLate) {
                    points = 0;
                    console.log('⏰ Task is LATE → 0 points');
                } else {
                    console.log('✅ Task is ON TIME');
                }
            }
        } catch (error: any) {
            console.log('ℹ️ Using default points calculation');
        }
        
        // Step 3: Save to database
        console.log('🔄 Step 3: Saving to database...');
        const submission = await prisma.taskSubmission.create({
            data: {
                taskId,
                userId,
                employeeId: user.employeeId,
                fileName: file.originalname,
                filePath: file.path,
                fileSize: file.size,
                fileType: file.mimetype,
                pointsAwarded: points,
                isLate: isLate,
                submittedAt: new Date()
            }
        });
        console.log('✅ Database record created:', submission.id);
        
        // Step 4: Update user points
        console.log('🔄 Step 4: Updating user points...');
        const updatedUser = await prisma.user.update({
            where: { id: userId },
            data: { 
                points: { increment: points },
                lastSubmissionAt: new Date()
            },
            select: { points: true, name: true }
        });
        console.log('✅ User points updated:', updatedUser.points);
        
        // Step 5: Attach file to ClickUp
        console.log('🔄 Step 5: Attaching file to ClickUp...');
        let fileAttached = false;
        try {
            await clickupService.attachFileToTask(taskId, file.path, file.originalname);
            fileAttached = true;
            console.log('✅ File attached to ClickUp successfully');
        } catch (attachError: any) {
            console.warn('⚠️ File attachment failed, trying fallback comment...');
            try {
                await clickupService.addFileMetadataComment(
                    taskId,
                    file.originalname,
                    file.size,
                    file.path
                );
                console.log('✅ Fallback comment added successfully');
            } catch (commentError: any) {
                console.error('❌ Fallback comment also failed:', commentError.message);
                // Don't throw - submission should still succeed
            }
        }
        
        // Step 6: Add submission details as comment to ClickUp
        console.log('🔄 Step 6: Adding submission details to ClickUp...');
        let commentAdded = false;
        try {
            if (submissionTitle || submissionDescription) {
                await clickupService.addSubmissionComment(
                    taskId,
                    user.name,
                    submissionTitle,
                    submissionDescription,
                    file.originalname,
                    points,
                    isLate
                );
                commentAdded = true;
                console.log('✅ Submission details added to ClickUp as comment');
            }
        } catch (commentError: any) {
            console.warn('⚠️ Failed to add submission comment:', commentError.message);
            // Don't throw - submission should still succeed
        }
        
        // Step 7: Clear cache (async)
        console.log('🔄 Step 7: Clearing cache...');
        setTimeout(() => {
            clickupService.clearAllCache();
        }, 500);
        
        // ===== SUCCESS RESPONSE =====
        console.log('\n🎉 TASK COMPLETED SUCCESSFULLY!');
        console.log('📤 Sending response to frontend...');
        
        const responseData = {
            success: true,
            message: 'Task submitted successfully!',
            data: {
                submissionId: submission.id,
                fileName: file.originalname,
                pointsAwarded: points,
                isLate: isLate,
                totalPoints: updatedUser.points,
                user: updatedUser.name,
                clickupUpdated: clickupUpdated,
                fileAttached: fileAttached,
                commentAdded: commentAdded,
                submissionTitle: submissionTitle,
                submissionDescription: submissionDescription
            }
        };
        
        console.log('Response:', JSON.stringify(responseData, null, 2));
        res.json(responseData);
        console.log('✅ Response sent!');
        
    } catch (error: any) {
        console.error('\n❌ TASK COMPLETION FAILED!');
        console.error('Error:', error.message);
        console.error('Stack:', error.stack);
        
        // Clean up uploaded file if exists
        if (req.file?.path && fs.existsSync(req.file.path)) {
            console.log('🗑️ Cleaning up uploaded file...');
            fs.unlinkSync(req.file.path);
        }
        
        // Detailed error response
        res.status(500).json({ 
            success: false,
            error: 'Task submission failed',
            details: error.message,
            type: error.constructor.name
        });
    }
});
// ========== DEBUG ENDPOINT ==========
router.get('/debug/tags', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: (req as any).user.uid },
      select: { employeeId: true, name: true }
    });
    
    // Get ALL tasks from ClickUp
    const listId = process.env.CLICKUP_REGULAR_TASKS_LIST_ID!;
    const { data } = await axios.get(`https://api.clickup.com/api/v2/list/${listId}/task`, {
      headers: { Authorization: process.env.CLICKUP_TOKEN! },
      params: { include_closed: false }
    });
    
    // Collect all unique tags
    const allTags = new Set<string>();
    data.tasks?.forEach((task: any) => {
      task.tags?.forEach((tag: any) => allTags.add(tag.name));
    });
    
    // Check which tasks have user's tag
    const userTasks = data.tasks?.filter((task: any) => 
      task.tags?.some((tag: any) => tag.name === user?.employeeId)
    ) || [];
    
    res.json({
      user: {
        id: user?.employeeId,
        name: user?.name
      },
      totalTasks: data.tasks?.length || 0,
      userTasksCount: userTasks.length,
      allTags: Array.from(allTags).sort(),
      sampleTasks: data.tasks?.slice(0, 3).map((t: any) => ({
        id: t.id,
        name: t.name,
        tags: t.tags?.map((tag: any) => tag.name) || [],
        hasUserTag: t.tags?.some((tag: any) => tag.name === user?.employeeId)
      }))
    });
    
  } catch (error: any) {
    res.status(500).json({ 
      error: error.message,
      details: 'Check CLICKUP_REGULAR_TASKS_LIST_ID and CLICKUP_TOKEN'
    });
  }
});

export default router;