"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiClient } from "@/lib/api-client";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/error";
import {
  BookOpen,
  PlayCircle,
  Clock,
  Users,
  Star,
  Search,
  Filter,
  Calendar,
  CheckCircle2,
  ArrowRight,
  BarChart3,
  Trophy,
  BookMarked,
  Loader2,
} from "lucide-react";

interface Course {
  id: string;
  title: string;
  description: string;
  instructor: string;
  instructorAvatar: string;
  thumbnail: string;
  progress: number;
  totalLessons: number;
  completedLessons: number;
  totalDuration: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  category: string;
  enrolledDate: string;
  lastAccessed: string;
  nextLesson: string;
  status: "active" | "completed" | "paused";
  rating: number;
  studentsCount: number;
  estimatedCompletion: string;
  certificates: number;
}

// Initial empty courses array - will be populated from API
const initialCourses: Course[] = [];

export default function MyCoursesPage() {
  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [filteredCourses, setFilteredCourses] =
    useState<Course[]>(initialCourses);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");

  useEffect(() => {
    loadEnrolledCourses();
  }, []);

  const loadEnrolledCourses = async () => {
    try {
      setIsLoading(true);
      const enrolledCourses = await apiClient.getEnrolledCourses();
      setCourses(enrolledCourses);
      setFilteredCourses(enrolledCourses);
    } catch (error) {
      console.error("Failed to load enrolled courses:", error);
      const errorMessage = getApiErrorMessage(error);
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Filter courses based on search term and filters
    let filtered = courses;

    if (searchTerm) {
      filtered = filtered.filter(
        (course) =>
          course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          course.instructor.toLowerCase().includes(searchTerm.toLowerCase()) ||
          course.category.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterStatus !== "all") {
      filtered = filtered.filter((course) => course.status === filterStatus);
    }

    if (filterCategory !== "all") {
      filtered = filtered.filter(
        (course) => course.category === filterCategory
      );
    }

    setFilteredCourses(filtered);
  }, [courses, searchTerm, filterStatus, filterCategory]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "text-success bg-success/10 border-success/20";
      case "active":
        return "text-primary bg-primary/10 border-primary/20";
      case "paused":
        return "text-warning bg-warning/10 border-warning/20";
      default:
        return "text-muted-foreground bg-muted/10 border-border/20";
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case "Beginner":
        return "text-success bg-success/10";
      case "Intermediate":
        return "text-warning bg-warning/10";
      case "Advanced":
        return "text-destructive bg-destructive/10";
      default:
        return "text-muted-foreground bg-muted/10";
    }
  };

  const getProgressColor = (progress: number) => {
    if (progress === 100) return "text-success";
    if (progress >= 50) return "text-primary";
    return "text-warning";
  };

  const categories = Array.from(
    new Set(courses.map((course) => course.category))
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-foreground">My Courses</h1>
          <p className="text-lg text-muted-foreground">
            Continue learning and track your progress
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="glass-card">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                  <BookOpen className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">
                    {courses.length}
                  </p>
                  <p className="text-xs text-muted-foreground">Total Courses</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <div className="w-10 h-10 rounded-lg bg-success/10 border border-success/20 flex items-center justify-center">
                  <CheckCircle2 className="h-5 w-5 text-success" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">
                    {courses.filter((c) => c.progress === 100).length}
                  </p>
                  <p className="text-xs text-muted-foreground">Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <div className="w-10 h-10 rounded-lg bg-warning/10 border border-warning/20 flex items-center justify-center">
                  <Clock className="h-5 w-5 text-warning" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">
                    {courses.filter((c) => c.progress < 100).length}
                  </p>
                  <p className="text-xs text-muted-foreground">In Progress</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <div className="w-10 h-10 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center">
                  <Trophy className="h-5 w-5 text-accent" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">0</p>
                  <p className="text-xs text-muted-foreground">Certificates</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Filters and Search */}
      <Card className="glass-card">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search courses, instructors, or categories..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 glass bg-surface-100/50"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[140px] glass">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="paused">Paused</SelectItem>
                </SelectContent>
              </Select>

              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="w-[160px] glass">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Course Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
            <p className="text-muted-foreground">Loading your courses...</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredCourses.map((course) => (
            <Link key={course.id} href={`/app/courses/${course.id}`}>
              <Card className="bg-gray-900 border-gray-800 hover:border-gray-700 transition-all duration-200 overflow-hidden group cursor-pointer">
                {/* Course cover image */}
                <div className="aspect-video bg-gray-900 flex items-center justify-center overflow-hidden">
                  {(course as any).thumbnailUrl ? (
                    <img
                      src={(course as any).thumbnailUrl}
                      alt={course.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        console.log(
                          "Image failed to load:",
                          (course as any).thumbnailUrl
                        );
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="text-center">
                      <div className="text-4xl md:text-5xl font-bold text-white mb-2">
                        Tayana<span className="text-orange-500">X</span>
                      </div>
                    </div>
                  )}
                </div>

                <CardContent className="p-6 space-y-4 bg-white">
                  {/* Course title */}
                  <div className="space-y-1">
                    <h3 className="text-lg font-semibold text-gray-900 line-clamp-2">
                      {course.title}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {course.instructor || "Tayana Academy"}
                    </p>
                  </div>

                  {/* Progress section */}
                  <div className="space-y-3 pt-4 border-t border-gray-100">
                    {/* Progress bar */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-medium text-gray-700">
                          Progress
                        </div>
                        <div className="text-sm text-gray-500">
                          {course.completedLessons}/{course.totalLessons}{" "}
                          Lessons
                        </div>
                      </div>
                      <Progress value={course.progress} className="h-2" />
                    </div>

                    {/* Status display */}
                    <div className="flex items-center justify-between">
                      <div className="text-left">
                        {course.progress === 100 ? (
                          <Badge className="bg-green-100 text-green-800 border-green-200">
                            ✓ Completed
                          </Badge>
                        ) : (
                          <div className="text-2xl font-bold text-gray-900">
                            {course.progress}%
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Empty State */}
      {filteredCourses.length === 0 && !isLoading && (
        <Card className="glass-card">
          <CardContent className="p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto">
              <BookOpen className="h-8 w-8 text-primary" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-semibold text-foreground">
                {searchTerm ||
                filterStatus !== "all" ||
                filterCategory !== "all"
                  ? "No courses found"
                  : "No courses enrolled yet"}
              </h3>
              <p className="text-muted-foreground">
                {searchTerm ||
                filterStatus !== "all" ||
                filterCategory !== "all"
                  ? "Try adjusting your filters or search terms"
                  : "Contact your academy trainer to assign you a course."}
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
