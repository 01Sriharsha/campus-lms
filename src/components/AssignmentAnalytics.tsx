import React, { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, TrendingUp, AlertTriangle, Download } from 'lucide-react';
import Card from './UI/Card';
import Button from './UI/Button';
import * as API from '../api/APICalls';

interface AssignmentAnalytics {
  courseId: string;
  courseName: string;
  assignmentId: string;
  assignmentTitle: string;
  type: 'quiz' | 'fill-in-blanks' | 'essay' | 'mcq';
  totalAssigned: number;
  submitted: number;
  averageScore: number;
  medianScore: number;
  highestScore: number;
  lowestScore: number;
  submissionRate: number;
  performanceDistribution: {
    excellent: number; // 80-100
    good: number; // 60-79
    average: number; // 40-59
    poor: number; // 0-39
  };
  studentScores: Array<{
    studentId: string;
    studentName: string;
    score: number;
    percentage: number;
    submittedAt?: string;
    status: 'submitted' | 'pending' | 'not-started';
  }>;
  questionAnalysis: Array<{
    questionId: string;
    questionNum: number;
    correctCount: number;
    totalAttempts: number;
    accuracy: number;
    difficulty: 'easy' | 'medium' | 'hard';
  }>;
  strugglingStudents: Array<{
    studentId: string;
    studentName: string;
    averageScore: number;
    needsHelp: boolean;
  }>;
}

interface AssignmentAnalyticsProps {
  courseId: string;
  courseName: string;
}

const AssignmentAnalytics: React.FC<AssignmentAnalyticsProps> = ({
  courseId,
  courseName
}) => {
  const [analytics, setAnalytics] = useState<AssignmentAnalytics[]>([]);
  const [selectedAssignment, setSelectedAssignment] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const courseData = await API.getCourseById(courseId);
      
      if (!courseData.assignments || courseData.assignments.length === 0) {
        setAnalytics([]);
        return;
      }

      // Calculate analytics for each assignment
      const analyticsData = courseData.assignments.map((assignment: any) => {
        const submissions = assignment.submissions || [];
        const submitted = submissions.length;
        const totalAssigned = courseData.students?.length || 0;
        
        // Calculate scores
        const scores = submissions
          .filter((s: any) => s.score !== undefined)
          .map((s: any) => s.percentage || 0);
        
        const averageScore = scores.length > 0 
          ? Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length)
          : 0;
        
        scores.sort((a: number, b: number) => a - b);
        const medianScore = scores.length > 0 
          ? scores[Math.floor(scores.length / 2)]
          : 0;
        
        const highestScore = scores.length > 0 ? Math.max(...scores) : 0;
        const lowestScore = scores.length > 0 ? Math.min(...scores) : 0;

        // Calculate performance distribution
        const performanceDistribution = {
          excellent: scores.filter((s: number) => s >= 80).length,
          good: scores.filter((s: number) => s >= 60 && s < 80).length,
          average: scores.filter((s: number) => s >= 40 && s < 60).length,
          poor: scores.filter((s: number) => s < 40).length
        };

        // Map student scores
        const studentScores = courseData.students?.map((student: any) => {
          const submission = submissions.find((s: any) => s.studentId === student._id);
          return {
            studentId: student._id,
            studentName: student.name,
            score: submission?.score || 0,
            percentage: submission?.percentage || 0,
            submittedAt: submission?.submittedAt,
            status: submission 
              ? (submission.status || 'submitted') 
              : 'not-started'
          };
        }) || [];

        // Analyze questions
        const questionAnalysis = (assignment.questions || []).map((question: any, idx: number) => {
          const correctCount = submissions.filter((s: any) => {
            const answer = s.answers?.find((a: any) => a.questionId === question.id);
            return answer?.isCorrect;
          }).length;

          return {
            questionId: question.id,
            questionNum: idx + 1,
            correctCount,
            totalAttempts: submitted,
            accuracy: submitted > 0 ? Math.round((correctCount / submitted) * 100) : 0,
            difficulty: question.difficulty || 'medium'
          };
        });

        // Find struggling students
        const strugglingStudents = studentScores
          .filter((s: any) => s.percentage < 60 && s.status === 'submitted')
          .map((s: any) => ({
            studentId: s.studentId,
            studentName: s.studentName,
            averageScore: s.percentage,
            needsHelp: s.percentage < 40
          }));

        return {
          courseId,
          courseName,
          assignmentId: assignment._id,
          assignmentTitle: assignment.title,
          type: assignment.type,
          totalAssigned,
          submitted,
          averageScore,
          medianScore,
          highestScore,
          lowestScore,
          submissionRate: totalAssigned > 0 ? Math.round((submitted / totalAssigned) * 100) : 0,
          performanceDistribution,
          studentScores,
          questionAnalysis,
          strugglingStudents
        };
      });

      setAnalytics(analyticsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch analytics');
    } finally {
      setLoading(false);
    }
  }, [courseId, courseName]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center h-40">
          <div className="text-gray-500">Loading analytics...</div>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-6 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700">
        <div className="flex items-center gap-3 text-red-700 dark:text-red-400">
          <AlertTriangle className="w-5 h-5" />
          <span>{error}</span>
        </div>
      </Card>
    );
  }

  if (analytics.length === 0) {
    return (
      <Card className="p-6 text-center">
        <BarChart3 className="w-12 h-12 mx-auto text-gray-400 mb-3" />
        <p className="text-gray-600 dark:text-gray-400">No assignment analytics available yet.</p>
      </Card>
    );
  }

  const selectedAnalytics = selectedAssignment 
    ? analytics.find(a => a.assignmentId === selectedAssignment)
    : analytics[0];

  const exportToCSV = () => {
    if (!selectedAnalytics) return;

    const csv = [
      ['Assignment Analytics Report'],
      ['Assignment:', selectedAnalytics.assignmentTitle],
      ['Course:', selectedAnalytics.courseName],
      ['Type:', selectedAnalytics.type],
      ['Generated:', new Date().toLocaleString()],
      [],
      ['Student Name', 'Score', 'Percentage', 'Status', 'Submitted Date'],
      ...selectedAnalytics.studentScores.map(s => [
        s.studentName,
        s.score,
        `${s.percentage}%`,
        s.status,
        s.submittedAt ? new Date(s.submittedAt).toLocaleDateString() : 'N/A'
      ])
    ];

    const csvContent = csv.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assignment-analytics-${selectedAnalytics.assignmentTitle}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Assignment Selector */}
      {analytics.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {analytics.map(a => (
            <button
              key={a.assignmentId}
              onClick={() => setSelectedAssignment(a.assignmentId)}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                selectedAssignment === a.assignmentId || (selectedAssignment === null && a === analytics[0])
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {a.assignmentTitle}
            </button>
          ))}
        </div>
      )}

      {selectedAnalytics && (
        <>
          {/* Header with Export */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                {selectedAnalytics.assignmentTitle}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {selectedAnalytics.type.toUpperCase()} • {selectedAnalytics.submitted} / {selectedAnalytics.totalAssigned} submitted
              </p>
            </div>
            <Button
              onClick={exportToCSV}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="p-4 text-center">
                <p className="text-sm text-gray-600 dark:text-gray-400">Submission Rate</p>
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                  {selectedAnalytics.submissionRate}%
                </p>
              </Card>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
              <Card className="p-4 text-center">
                <p className="text-sm text-gray-600 dark:text-gray-400">Average Score</p>
                <p className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">
                  {selectedAnalytics.averageScore}%
                </p>
              </Card>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <Card className="p-4 text-center">
                <p className="text-sm text-gray-600 dark:text-gray-400">Highest Score</p>
                <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400 mt-1">
                  {selectedAnalytics.highestScore}%
                </p>
              </Card>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
              <Card className="p-4 text-center">
                <p className="text-sm text-gray-600 dark:text-gray-400">Median Score</p>
                <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">
                  {selectedAnalytics.medianScore}%
                </p>
              </Card>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <Card className="p-4 text-center">
                <p className="text-sm text-gray-600 dark:text-gray-400">Lowest Score</p>
                <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">
                  {selectedAnalytics.lowestScore}%
                </p>
              </Card>
            </motion.div>
          </div>

          {/* Performance Distribution */}
          <Card className="p-6">
            <h4 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Performance Distribution
            </h4>
            <div className="grid grid-cols-4 gap-4">
              {[
                { label: 'Excellent (80-100%)', value: selectedAnalytics.performanceDistribution.excellent, color: 'bg-green-500' },
                { label: 'Good (60-79%)', value: selectedAnalytics.performanceDistribution.good, color: 'bg-blue-500' },
                { label: 'Average (40-59%)', value: selectedAnalytics.performanceDistribution.average, color: 'bg-orange-500' },
                { label: 'Poor (0-39%)', value: selectedAnalytics.performanceDistribution.poor, color: 'bg-red-500' }
              ].map((cat) => (
                <div key={cat.label} className="text-center">
                  <div className={`${cat.color} rounded-full w-16 h-16 mx-auto flex items-center justify-center text-white font-bold text-xl mb-2`}>
                    {cat.value}
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-400">{cat.label}</p>
                </div>
              ))}
            </div>
          </Card>

          {/* Struggling Students */}
          {selectedAnalytics.strugglingStudents.length > 0 && (
            <Card className="p-6 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700">
              <h4 className="font-semibold text-orange-900 dark:text-orange-100 mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Students Needing Help ({selectedAnalytics.strugglingStudents.length})
              </h4>
              <div className="space-y-2">
                {selectedAnalytics.strugglingStudents.map(student => (
                  <div key={student.studentId} className="flex items-center justify-between p-3 bg-white dark:bg-gray-800 rounded-lg">
                    <span className="font-medium text-gray-900 dark:text-white">{student.studentName}</span>
                    <div className="flex items-center gap-3">
                      <span className={`text-sm font-semibold ${
                        student.needsHelp ? 'text-red-600' : 'text-orange-600'
                      }`}>
                        {student.averageScore}%
                      </span>
                      {student.needsHelp && (
                        <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-medium">
                          Critical
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Question Analysis */}
          {selectedAnalytics.questionAnalysis.length > 0 && (
            <Card className="p-6">
              <h4 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Question-by-Question Analysis
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left py-2 px-4 text-gray-700 dark:text-gray-300">Question</th>
                      <th className="text-center py-2 px-4 text-gray-700 dark:text-gray-300">Correct</th>
                      <th className="text-center py-2 px-4 text-gray-700 dark:text-gray-300">Total</th>
                      <th className="text-center py-2 px-4 text-gray-700 dark:text-gray-300">Accuracy</th>
                      <th className="text-center py-2 px-4 text-gray-700 dark:text-gray-300">Difficulty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedAnalytics.questionAnalysis.map(q => (
                      <tr key={q.questionId} className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800">
                        <td className="py-3 px-4 text-gray-900 dark:text-white">Q{q.questionNum}</td>
                        <td className="py-3 px-4 text-center">{q.correctCount}</td>
                        <td className="py-3 px-4 text-center">{q.totalAttempts}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`font-semibold ${
                            q.accuracy >= 80 ? 'text-green-600' :
                            q.accuracy >= 60 ? 'text-blue-600' :
                            q.accuracy >= 40 ? 'text-orange-600' :
                            'text-red-600'
                          }`}>
                            {q.accuracy}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            q.difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                            q.difficulty === 'medium' ? 'bg-blue-100 text-blue-700' :
                            'bg-red-100 text-red-700'
                          }`}>
                            {q.difficulty}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Student Scores Table */}
          <Card className="p-6">
            <h4 className="font-semibold text-gray-900 dark:text-white mb-4">Student Scores</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left py-2 px-4 text-gray-700 dark:text-gray-300">Student Name</th>
                    <th className="text-center py-2 px-4 text-gray-700 dark:text-gray-300">Score</th>
                    <th className="text-center py-2 px-4 text-gray-700 dark:text-gray-300">Percentage</th>
                    <th className="text-center py-2 px-4 text-gray-700 dark:text-gray-300">Status</th>
                    <th className="text-left py-2 px-4 text-gray-700 dark:text-gray-300">Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedAnalytics.studentScores
                    .sort((a, b) => b.percentage - a.percentage)
                    .map(student => (
                      <tr key={student.studentId} className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800">
                        <td className="py-3 px-4 text-gray-900 dark:text-white font-medium">{student.studentName}</td>
                        <td className="py-3 px-4 text-center">{student.score}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`font-semibold ${
                            student.percentage >= 80 ? 'text-green-600' :
                            student.percentage >= 60 ? 'text-blue-600' :
                            student.percentage >= 40 ? 'text-orange-600' :
                            'text-red-600'
                          }`}>
                            {student.percentage}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            student.status === 'submitted' ? 'bg-green-100 text-green-700' :
                            student.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                            {student.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                          {student.submittedAt ? new Date(student.submittedAt).toLocaleDateString() : 'N/A'}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
};

export default AssignmentAnalytics;
