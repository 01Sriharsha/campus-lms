// src/api/api.ts
import axios from "axios";

const API_URL = "http://localhost:3000/api";

// Axios instance with optional interceptors
const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

// You can also set Authorization header here automatically if storing token in localStorage
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ------------------- Auth -------------------

export const register = async (data: {
  name: string;
  email: string;
  password: string;
  role: "student" | "teacher";
}) => {
  const res = await apiClient.post("/auth/register", data);
  return res.data;
};

export const login = async (data: {
  email: string;
  password: string;
  role: "student" | "teacher" | "parent";
}) => {
  const res = await apiClient.post("/auth/login", data);
  return res.data;
};

export const verifyToken = async () => {
  const res = await apiClient.get("/auth/verify");
  return res.data;
};

// ------------------- Users -------------------

export const getProfile = async () => {
  const res = await apiClient.get("/users/profile");
  return res.data;
};

export const updateProfile = async (data: {
  name?: string;
  preferences?: Record<string, any>;
}) => { 
  const res = await apiClient.put("/users/profile", data);
  return res.data;
};

export const getStudents = async () => {
  const res = await apiClient.get("/users/students");
  return res.data;
};

export const getLeaderboardData = async () => {
  const res = await apiClient.get("/users/leaderboard");
  return res.data;
};

// ------------------- Courses -------------------

export const getCourses = async () => {
  const res = await apiClient.get("/courses");
  return res.data;
};

export const createCourse = async (data: {
  title: string;
  description: string;
}) => {
  const res = await apiClient.post("/courses", data);
  return res.data;
};

export const getCourseById = async (id: string) => {
  const res = await apiClient.get(`/courses/${id}`);
  return res.data;
};

// ------------------- AI -------------------

export const chatWithAI = async (
  _inputMessage: string,
  _selectedSubject: string,
  data: {
    message: string;
    subject?: string;
    context?: string;
  }
) => {
  const res = await apiClient.post("/ai/chat", data);
  return res.data;
};

export const generateContent = async (data: {
  topic: string;
  difficulty: string;
  contentType: string;
  targetAudience: string;
}) => {
  const res = await apiClient.post("/ai/generate-content", data);
  return res.data;
};

export const analyzePerformance = async (data: {
  studentData: any;
  subject: string;
}) => {
  const res = await apiClient.post("/ai/analyze-performance", data);
  return res.data;
};

// ------------------- Health -------------------

export const healthCheck = async () => {
  const res = await apiClient.get("/health");
  return res.data;
};

export const getAllStudents = async () => {
  const res = await apiClient.get("/users/students");
  return res.data;
};

export const getMyProfile = async () => {
  const res = await apiClient.get("/users/profile");
  return res.data;
};

export const getAllCourses = async () => {
  const res = await apiClient.get("/courses");
  return res.data;
};

export const submitAssignment = async (_courseId: any, assignmentId: any) => {
  const res = await apiClient.post(`/courses/submit/${assignmentId}`);
  return res.data;
};

export const addStudentToCourse = async (courseId: any, studentId: any) => {
  const res = await apiClient.post(`/courses/${courseId}/add-student`, {
    studentId,
  });
  return res.data;
};

export const addAssignmentToCourse = async (courseId: any, assignment: any) => {
  const res = await apiClient.post(
    `/courses/${courseId}/add-assignment`,
    assignment
  );
  return res.data;
};

export const updateCourse = async (courseId: string, data: {
  title?: string;
  description?: string;
}) => {
  const res = await apiClient.put(`/courses/${courseId}`, data);
  return res.data;
};

export const deleteCourse = async (courseId: string) => {
  const res = await apiClient.delete(`/courses/${courseId}`);
  return res.data;
};

export const removeStudentFromCourse = async (courseId: string, studentId: string) => {
  const res = await apiClient.post(`/courses/${courseId}/remove-student`, { studentId });
  return res.data;
};

export const deleteAssignment = async (courseId: string, assignmentId: string) => {
  const res = await apiClient.delete(`/courses/${courseId}/assignment/${assignmentId}`);
  return res.data;
};

export const generateAssignment = async (courseId: string, data: {
  title: string;
  description: string;
  dueDate: string;
  points: number;
  type: 'quiz' | 'fill-in-blanks' | 'essay' | 'mcq';
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  numberOfQuestions: number;
}) => {
  const res = await apiClient.post(`/courses/${courseId}/generate-assignment`, data);
  return res.data;
};

export const submitAssignmentAnswers = async (courseId: string, assignmentId: string, data: {
  answers: Array<{
    questionId: string;
    studentAnswer: string;
  }>;
}) => {
  const res = await apiClient.post(`/courses/${courseId}/assignments/${assignmentId}/submit`, data);
  return res.data;
};

export const getAssignmentDetails = async (courseId: string, assignmentId: string) => {
  const res = await apiClient.get(`/courses/${courseId}/assignments/${assignmentId}`);
  return res.data;
};

export const getCourseAssignments = async (courseId: string) => {
  const res = await apiClient.get(`/courses/${courseId}/assignments`);
  return res.data;
};

// ------------------- Resume Analytics -------------------

export const analyzeResume = async (
  resume: File,
  jobDescription?: File | string
) => {
  const formData = new FormData();
  formData.append('resume', resume);
  
  if (jobDescription instanceof File) {
    formData.append('jd', jobDescription);
  } else if (typeof jobDescription === 'string' && jobDescription.trim()) {
    formData.append('job_description', jobDescription);
  }
  
  // Direct fetch to resume analyzer service (port 8000)
  const response = await fetch('http://localhost:8000/analyze', {
    method: 'POST',
    body: formData,
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Resume analysis failed');
  }
  
  return response.json();
};

export const getResumeResources = async (skills?: string[]) => {
  // Direct fetch to resume analyzer service (port 8000)
  const response = await fetch('http://localhost:8000/resources', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ skills: skills || [] }),
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to fetch resources');
  }
  
  return response.json();
};

