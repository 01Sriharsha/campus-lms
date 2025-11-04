import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Users, 
  BookOpen, 
  TrendingUp, 
  AlertTriangle,
  Calendar,
  MessageCircle,
  FileText,
  Brain,
  Eye
} from 'lucide-react';
import Card from '../../components/UI/Card';
import ProgressChart from '../../components/Charts/ProgressChart';
import AssignmentAnalytics from '../../components/AssignmentAnalytics';
import TeacherAssignmentView from '../../components/TeacherAssignmentView';
import * as API from '../../api/APICalls'

const TeacherDashboard: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [classData, setClassData] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'analytics' | 'assignments'>('overview');
  const [courseAssignments, setCourseAssignments] = useState<any[]>([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [showAssignmentView, setShowAssignmentView] = useState(false);

  const recentActivities = [
    { id: 1, type: 'assignment', title: 'Calculus Assignment Due', time: '2 hours ago' },
    { id: 2, type: 'question', title: 'Student asked about integration', time: '4 hours ago' },
    { id: 3, type: 'content', title: 'New AI content generated', time: '1 day ago' }
  ];

  useEffect(() => {
    const fetchData = async () => {
      try {
        const studentsRes = await API.getStudents();
        setStudents(studentsRes);

        const coursesRes = await API.getCourses();
        setCourses(coursesRes);
        if (coursesRes.length > 0) {
          setSelectedCourseId(coursesRes[0]._id);
        }
        
        // Generate mock performance data for each student
        const mockPerformanceData = studentsRes.map((student: any, index: number) => {
          // Generate mock test scores between 60-95
          const baseScore = Math.floor(Math.random() * 35) + 60;
          
          return {
            name: student.name || `Student ${index + 1}`,
            progress: baseScore,
            engagement: baseScore + Math.floor(Math.random() * 10), // Slightly higher engagement scores
          };
        });
        
        setClassData(mockPerformanceData);
      } catch (err) {
        console.error('Failed to fetch students data:', err);
      }
    };

    fetchData();
  }, []);

  // Fetch assignments when course changes
  useEffect(() => {
    const fetchAssignments = async () => {
      if (!selectedCourseId) return;
      try {
        const assignments = await API.getCourseAssignments(selectedCourseId);
        setCourseAssignments(assignments);
      } catch (err) {
        console.error('Failed to fetch assignments:', err);
        setCourseAssignments([]);
      }
    };

    fetchAssignments();
  }, [selectedCourseId]);

  return (
    <div className="space-y-6">
      {/* Tab Navigation */}
      <div className="flex space-x-4 border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-3 font-medium border-b-2 transition-colors ${
            activeTab === 'overview'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
          }`}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab('assignments')}
          className={`px-4 py-3 font-medium border-b-2 transition-colors ${
            activeTab === 'assignments'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
          }`}
        >
          Assignments
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-3 font-medium border-b-2 transition-colors ${
            activeTab === 'analytics'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
          }`}
        >
          Assignment Analytics
        </button>
      </div>

      {/* Analytics Tab */}
      {activeTab === 'analytics' && selectedCourseId && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              Assignment Analytics
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              View detailed performance metrics and student progress
            </p>
          </div>
          <AssignmentAnalytics
            courseId={selectedCourseId}
            courseName={courses.find(c => c._id === selectedCourseId)?.title || 'Course'}
          />
        </motion.div>
      )}

      {/* Assignments Tab */}
      {activeTab === 'assignments' && selectedCourseId && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              View Assignments
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              View all generated questions and answers for your assignments
            </p>
          </div>

          {/* Course Selection */}
          <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-2">
              Select Course
            </label>
            <select
              value={selectedCourseId || ''}
              onChange={(e) => {
                const courseId = e.target.value;
                setSelectedCourseId(courseId);
                setSelectedAssignmentId(null);
              }}
              className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {courses.map(course => (
                <option key={course._id} value={course._id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>

          {/* Assignments List */}
          {showAssignmentView && selectedAssignmentId ? (
            <TeacherAssignmentView
              assignmentId={selectedAssignmentId}
              courseId={selectedCourseId}
              onClose={() => {
                setShowAssignmentView(false);
                setSelectedAssignmentId(null);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {courseAssignments.map(assignment => (
                <Card
                  key={assignment.id}
                  className="p-4 hover:shadow-lg transition cursor-pointer"
                  onClick={() => {
                    setSelectedAssignmentId(assignment.id);
                    setShowAssignmentView(true);
                  }}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                        {assignment.title}
                      </h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{assignment.topic}</p>
                    </div>
                    <Eye className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">Type:</span>
                      <span className="font-medium text-gray-900 dark:text-white capitalize">
                        {assignment.type}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">Difficulty:</span>
                      <span className="font-medium text-gray-900 dark:text-white capitalize">
                        {assignment.difficulty}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">Questions:</span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {assignment.totalQuestions}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-gray-200 dark:border-gray-700">
                      <span className="text-gray-600 dark:text-gray-400">Submissions:</span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {assignment.submissionCount}/{assignment.totalStudents}
                      </span>
                    </div>
                  </div>

                  <button className="w-full mt-4 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition">
                    View Questions & Answers
                  </button>
                </Card>
              ))}

              {courseAssignments.length === 0 && (
                <div className="col-span-full text-center py-12">
                  <FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600 dark:text-gray-400">
                    No assignments created yet for this course
                  </p>
                </div>
              )}
            </div>
          )}
        </motion.div>
      )}

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-green-500 to-blue-600 rounded-xl p-6 text-white"
      >
        <h1 className="text-2xl font-bold mb-2">Good morning, Teacher!</h1>
        <p className="text-green-100">Here's what's happening in your classes today</p>
        <div className="mt-4 flex items-center space-x-6">
          <div className="flex items-center space-x-2">
            <Users className="w-5 h-5" />
            <span>{students.length} Active Students</span>
          </div>
          <div className="flex items-center space-x-2">
            <BookOpen className="w-5 h-5" />
            <span>6 Active Courses</span>
          </div>
        </div>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 dark:text-gray-400 text-sm">Total Students</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{students.length}</p>
            </div>
            <Users className="w-8 h-8 text-blue-500" />
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 dark:text-gray-400 text-sm">Active Courses</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">2</p>
            </div>
            <BookOpen className="w-8 h-8 text-green-500" />
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 dark:text-gray-400 text-sm">Avg. Performance</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">77%</p>
            </div>
            <TrendingUp className="w-8 h-8 text-purple-500" />
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 dark:text-gray-400 text-sm">Need Attention</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">0</p>
            </div>
            <AlertTriangle className="w-8 h-8 text-red-500" />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Class Performance Chart */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Class Performance Overview
          </h3>
          <ProgressChart data={classData} height={250} />
        </Card>

        {/* Students Needing Attention */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <AlertTriangle className="w-6 h-6 text-red-500 mr-2" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Students Need Attention
              </h3>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <div className="bg-green-50 dark:bg-green-900/30 rounded-full p-4 mb-4">
              <div className="text-green-500 w-12 h-12">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              All Students Are Doing Well!
            </h4>
            <p className="text-gray-600 dark:text-gray-400 max-w-sm">
              Currently, all students are performing at satisfactory levels. Keep up the great work in maintaining this positive learning environment!
            </p>
          </div>
        </Card>
      </div>

      {/* AI Content & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AI Content Generation */}
        <Card className="p-6">
          <div className="flex items-center mb-4">
            <Brain className="w-6 h-6 text-purple-500 mr-2" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              AI Content Assistant
            </h3>
          </div>
          <div className="space-y-3">
            <div className="bg-purple-50 dark:bg-purple-900/50 p-3 rounded-lg">
              <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                Ilm has generated new content for struggling students in Mathematics.
              </p>
              <div className="flex space-x-2">
                <button className="px-3 py-1 bg-purple-600 text-white text-xs rounded hover:bg-purple-700">
                  Review Content
                </button>
                <button className="px-3 py-1 border border-purple-600 text-purple-600 text-xs rounded hover:bg-purple-50">
                  Generate More
                </button>
              </div>
            </div>
          </div>
        </Card>

        {/* Recent Activities */}
        <Card className="p-6">
          <div className="flex items-center mb-4">
            <Calendar className="w-6 h-6 text-blue-500 mr-2" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Recent Activities
            </h3>
          </div>
          <div className="space-y-3">
            {recentActivities.map((activity) => (
              <div key={activity.id} className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <div className="flex-shrink-0">
                  {activity.type === 'assignment' && <FileText className="w-5 h-5 text-blue-500" />}
                  {activity.type === 'question' && <MessageCircle className="w-5 h-5 text-green-500" />}
                  {activity.type === 'content' && <Brain className="w-5 h-5 text-purple-500" />}
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-gray-900 dark:text-white text-sm">{activity.title}</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{activity.time}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
        </motion.div>
      )}
    </div>
  );
};

export default TeacherDashboard;
