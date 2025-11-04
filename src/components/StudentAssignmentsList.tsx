import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Clock, Award } from 'lucide-react';
import Card from './UI/Card';
import Button from './UI/Button';
import * as API from '../api/APICalls';

interface Assignment {
  id: string;
  title: string;
  description: string;
  type: 'quiz' | 'fill-in-blanks' | 'essay' | 'mcq';
  topic: string;
  difficulty: string;
  questions: any[];
  totalQuestions: number;
  points: number;
  dueDate: string;
  submissions: any[];
}

interface StudentAssignmentsListProps {
  courseId: string;
  courseName: string;
  onSelectAssignment: (assignment: Assignment) => void;
}

const StudentAssignmentsList: React.FC<StudentAssignmentsListProps> = ({
  courseId,
  courseName,
  onSelectAssignment
}) => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const fetchAssignments = useCallback(async () => {
    try {
      setLoading(true);
      const course = await API.getCourseById(courseId);
      setAssignments(course.assignments || []);
    } catch (error) {
      console.error('Failed to fetch assignments:', error);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  const getAssignmentStatus = (assignment: Assignment) => {
    const submission = assignment.submissions?.[0];
    if (!submission) return 'pending';
    return submission.status || 'pending';
  };

  const getAssignmentScore = (assignment: Assignment) => {
    const submission = assignment.submissions?.[0];
    if (!submission) return null;
    return {
      score: submission.score,
      total: submission.totalPoints,
      percentage: submission.percentage
    };
  };

  const getDaysUntilDue = (dueDate: string) => {
    const due = new Date(dueDate).getTime();
    const now = new Date().getTime();
    const days = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
    return days;
  };

  const isOverdue = (dueDate: string) => {
    return getDaysUntilDue(dueDate) < 0;
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'quiz':
        return 'bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200';
      case 'mcq':
        return 'bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200';
      case 'fill-in-blanks':
        return 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200';
      case 'essay':
        return 'bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200';
      default:
        return 'bg-gray-100 dark:bg-gray-900/30 text-gray-800 dark:text-gray-200';
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty?.toLowerCase()) {
      case 'easy':
        return 'text-green-600 dark:text-green-400';
      case 'medium':
        return 'text-yellow-600 dark:text-yellow-400';
      case 'hard':
        return 'text-red-600 dark:text-red-400';
      default:
        return 'text-gray-600 dark:text-gray-400';
    }
  };

  const filteredAssignments = assignments.filter(assignment => {
    if (filter === 'pending') return getAssignmentStatus(assignment) === 'pending';
    if (filter === 'completed') return getAssignmentStatus(assignment) !== 'pending';
    return true;
  });

  if (loading) {
    return (
      <Card className="p-8">
        <div className="flex justify-center items-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600 dark:text-gray-400">Loading assignments...</span>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Assignments</h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">{courseName}</p>
        </div>

        {/* Filter */}
        <div className="flex gap-2">
          {(['all', 'pending', 'completed'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === f
                  ? 'bg-blue-600 text-white dark:bg-blue-700'
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Assignments List */}
      {filteredAssignments.length === 0 ? (
        <Card className="p-8 text-center">
          <FileText className="w-12 h-12 text-gray-400 dark:text-gray-600 mx-auto mb-3" />
          <p className="text-gray-600 dark:text-gray-400">
            {assignments.length === 0 
              ? 'No assignments yet' 
              : 'No assignments match the selected filter'}
          </p>
        </Card>
      ) : (
        <motion.div
          className="grid gap-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <AnimatePresence>
            {filteredAssignments.map((assignment, idx) => {
              const status = getAssignmentStatus(assignment);
              const score = getAssignmentScore(assignment);
              const isCompleted = status !== 'pending';
              const daysLeft = getDaysUntilDue(assignment.dueDate);
              const overdue = isOverdue(assignment.dueDate);

              return (
                <motion.div
                  key={assignment.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ delay: idx * 0.1 }}
                >
                  <Card className="p-4 hover:shadow-lg dark:hover:shadow-lg/50 transition-shadow cursor-pointer"
                    onClick={() => !isCompleted && onSelectAssignment(assignment)}
                  >
                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                      {/* Assignment Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start gap-3 mb-2">
                          <div className="flex-1">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white truncate">
                              {assignment.title}
                            </h3>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                              {assignment.topic}
                            </p>
                          </div>
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${getTypeColor(assignment.type)}`}>
                            {assignment.type.charAt(0).toUpperCase() + assignment.type.slice(1).replace('-', ' ')}
                          </span>
                        </div>

                        {/* Assignment Details */}
                        <div className="flex flex-wrap gap-3 mt-3 text-sm">
                          <span className={`font-medium ${getDifficultyColor(assignment.difficulty)}`}>
                            📊 {assignment.difficulty.charAt(0).toUpperCase() + assignment.difficulty.slice(1)}
                          </span>
                          <span className="text-gray-600 dark:text-gray-400">
                            <FileText className="w-4 h-4 inline mr-1" />
                            {assignment.totalQuestions} questions
                          </span>
                          <span className="text-gray-600 dark:text-gray-400">
                            <Award className="w-4 h-4 inline mr-1" />
                            {assignment.points} pts
                          </span>
                          <span className={`flex items-center gap-1 ${overdue ? 'text-red-600 dark:text-red-400 font-bold' : 'text-gray-600 dark:text-gray-400'}`}>
                            <Clock className="w-4 h-4" />
                            {overdue ? `Overdue ${Math.abs(daysLeft)} days` : `${daysLeft} days left`}
                          </span>
                        </div>
                      </div>

                      {/* Status and Score */}
                      <div className="flex flex-col items-end gap-3 min-w-fit">
                        {isCompleted ? (
                          <>
                            <div className="text-right">
                              <p className="text-xs text-gray-500 dark:text-gray-400">Score</p>
                              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                                {score?.percentage}%
                              </p>
                              <p className="text-xs text-gray-600 dark:text-gray-400">
                                {score?.score}/{score?.total}
                              </p>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                              status === 'evaluated'
                                ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200'
                                : 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200'
                            }`}>
                              {status === 'evaluated' ? '✓ Evaluated' : '⏳ Pending Review'}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200">
                              Pending
                            </span>
                            <Button
                              onClick={() => onSelectAssignment(assignment)}
                              className="bg-blue-600 hover:bg-blue-700 text-xs py-1"
                            >
                              Start Now
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
};

export default StudentAssignmentsList;
