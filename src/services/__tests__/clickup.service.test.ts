import { ClickUpService } from '../clickup.service';
import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';

// Mock dependencies
jest.mock('axios');
jest.mock('fs');
jest.mock('form-data');

const mockedAxios = axios as jest.Mocked<typeof axios>;
const mockedFs = fs as jest.Mocked<typeof fs>;

describe('ClickUpService - File Attachment', () => {
  let service: ClickUpService;
  let mockFormData: any;

  beforeEach(() => {
    // Set up environment variable
    process.env.CLICKUP_TOKEN = 'test-token-123';
    
    // Reset mocks
    jest.clearAllMocks();
    
    // Setup FormData mock
    mockFormData = {
      append: jest.fn(),
      getHeaders: jest.fn().mockReturnValue({ 'content-type': 'multipart/form-data' })
    };
    (FormData as any).mockImplementation(() => mockFormData);
    
    // Setup axios.create mock
    mockedAxios.create = jest.fn().mockReturnValue({
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn()
    } as any);
    
    // Setup axios.post mock for file attachment
    mockedAxios.post = jest.fn();
    
    // Setup fs.createReadStream mock
    mockedFs.createReadStream = jest.fn().mockReturnValue('mock-stream' as any);
    
    // Create service instance
    service = new ClickUpService();
  });

  describe('attachFileToTask', () => {
    it('should successfully attach file to ClickUp task', async () => {
      const taskId = 'task123';
      const filePath = '/uploads/test-file.pdf';
      const fileName = 'test-file.pdf';
      const mockResponse = { data: { id: 'attachment123', url: 'https://clickup.com/file' } };

      mockedAxios.post.mockResolvedValue(mockResponse);

      const result = await service.attachFileToTask(taskId, filePath, fileName);

      // Verify file stream was created
      expect(mockedFs.createReadStream).toHaveBeenCalledWith(filePath);
      
      // Verify FormData was created and file was appended
      expect(mockFormData.append).toHaveBeenCalledWith('attachment', 'mock-stream', fileName);
      
      // Verify axios.post was called with correct parameters
      expect(mockedAxios.post).toHaveBeenCalledWith(
        `https://api.clickup.com/api/v2/task/${taskId}/attachment`,
        mockFormData,
        expect.objectContaining({
          headers: expect.objectContaining({
            'content-type': 'multipart/form-data',
            Authorization: expect.any(String)
          })
        })
      );
      
      // Verify result
      expect(result).toEqual(mockResponse.data);
    });

    it('should preserve original file name when attaching', async () => {
      const taskId = 'task456';
      const filePath = '/uploads/generated-name-12345.pdf';
      const originalFileName = 'My Document.pdf';

      mockedAxios.post.mockResolvedValue({ data: { id: 'attachment456' } });

      await service.attachFileToTask(taskId, filePath, originalFileName);

      // Verify the original file name is used, not the generated path
      expect(mockFormData.append).toHaveBeenCalledWith('attachment', 'mock-stream', originalFileName);
    });

    it('should throw error when attachment fails', async () => {
      const taskId = 'task789';
      const filePath = '/uploads/test.pdf';
      const fileName = 'test.pdf';
      const mockError = new Error('ClickUp API error');

      mockedAxios.post.mockRejectedValue(mockError);

      await expect(service.attachFileToTask(taskId, filePath, fileName)).rejects.toThrow('ClickUp API error');
    });
  });

  describe('addFileMetadataComment', () => {
    it('should add fallback comment when attachment fails', async () => {
      const taskId = 'task123';
      const fileName = 'document.pdf';
      const fileSize = 1024000; // 1000 KB
      const filePath = '/uploads/document.pdf';

      // Mock the addTaskComment method
      const addTaskCommentSpy = jest.spyOn(service, 'addTaskComment').mockResolvedValue({});

      await service.addFileMetadataComment(taskId, fileName, fileSize, filePath);

      // Verify addTaskComment was called
      expect(addTaskCommentSpy).toHaveBeenCalledWith(
        taskId,
        expect.stringContaining(fileName)
      );
      
      // Verify comment includes file metadata
      const commentText = addTaskCommentSpy.mock.calls[0][1];
      expect(commentText).toContain(fileName);
      expect(commentText).toContain('1000.00 KB'); // File size in KB
      expect(commentText).toContain(filePath);
      expect(commentText).toContain('File Submission');
    });

    it('should notify administrators in fallback comment', async () => {
      const taskId = 'task456';
      const fileName = 'report.docx';
      const fileSize = 512000;
      const filePath = '/uploads/report.docx';

      const addTaskCommentSpy = jest.spyOn(service, 'addTaskComment').mockResolvedValue({});

      await service.addFileMetadataComment(taskId, fileName, fileSize, filePath);

      const commentText = addTaskCommentSpy.mock.calls[0][1];
      expect(commentText).toContain('Administrator');
      expect(commentText).toContain('Action Required');
    });

    it('should throw error when comment fails', async () => {
      const taskId = 'task789';
      const fileName = 'test.pdf';
      const fileSize = 1024;
      const filePath = '/uploads/test.pdf';
      const mockError = new Error('Comment API error');

      jest.spyOn(service, 'addTaskComment').mockRejectedValue(mockError);

      await expect(
        service.addFileMetadataComment(taskId, fileName, fileSize, filePath)
      ).rejects.toThrow('Comment API error');
    });
  });
});
