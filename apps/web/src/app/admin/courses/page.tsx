"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Search,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  Calendar as CalendarIcon,
  BookOpen,
  Filter,
} from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { toast } from "sonner";
import { Course, CourseStatus, CourseLevel } from "@/lib/api-client";
import { CreateCourseDialog } from "@/components/admin/courses/create-course-dialog";
import { EditCourseDialog } from "@/components/admin/courses/edit-course-dialog";
import { DeleteCourseDialog } from "@/components/admin/courses/delete-course-dialog";
import { format } from "date-fns";

const statusColors = {
  [CourseStatus.DRAFT]: "bg-warning/10 text-warning border-warning/20",
  [CourseStatus.PUBLISHED]: "bg-success/10 text-success border-success/20",
  [CourseStatus.ARCHIVED]: "bg-muted/10 text-muted-foreground border-muted/20",
};

const levelColors = {
  [CourseLevel.BEGINNER]: "bg-primary/10 text-primary border-primary/20",
  [CourseLevel.INTERMEDIATE]: "bg-accent/10 text-accent border-accent/20",
  [CourseLevel.ADVANCED]:
    "bg-destructive/10 text-destructive border-destructive/20",
};

const PAGE_SIZE = 10;

const COURSE_CATEGORIES = [
  "Webinar",
  "Workshop",
  "AI Automation",
  "HR",
  "Acumatica",
] as const;

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCoursesCount, setTotalCoursesCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [publishedCount, setPublishedCount] = useState(0);
  const [draftCount, setDraftCount] = useState(0);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [updatedStartDate, setUpdatedStartDate] = useState<Date | undefined>(
    undefined
  );
  const [updatedEndDate, setUpdatedEndDate] = useState<Date | undefined>(
    undefined
  );
  const [batchCounts, setBatchCounts] = useState<Record<string, number>>({});
  const [learnerCounts, setLearnerCounts] = useState<Record<string, number>>({});

  const updatedRangeKey = useMemo(
    () =>
      [
        updatedStartDate?.toISOString() ?? "",
        updatedEndDate?.toISOString() ?? "",
      ].join("|"),
    [updatedStartDate, updatedEndDate]
  );

  const fetchBatchCounts = useCallback(async (courseIds: string[]) => {
    try {
      const counts: Record<string, number> = {};
      
      // Fetch batches for all courses in parallel
      const batchPromises = courseIds.map(async (courseId) => {
        try {
          const response = await apiClient.getBatchesByCourse(courseId, {
            page: 1,
            limit: 1, // We only need the total count
          });
          return { courseId, count: response.total ?? 0 };
        } catch (error) {
          console.error(`Failed to fetch batches for course ${courseId}:`, error);
          return { courseId, count: 0 };
        }
      });

      const results = await Promise.all(batchPromises);
      results.forEach(({ courseId, count }) => {
        counts[courseId] = count;
      });

      setBatchCounts(counts);
    } catch (error) {
      console.error("Failed to fetch batch counts:", error);
    }
  }, []);

  const fetchLearnerCounts = useCallback(async (courseIds: string[]) => {
    try {
      const counts: Record<string, number> = {};
      
      // Fetch enrollment statistics for all courses in parallel
      const learnerPromises = courseIds.map(async (courseId) => {
        try {
          const response = await apiClient.getEnrollmentStatistics(courseId);
          return { courseId, count: response.totalEnrollments ?? 0 };
        } catch (error) {
          console.error(`Failed to fetch learners for course ${courseId}:`, error);
          return { courseId, count: 0 };
        }
      });

      const results = await Promise.all(learnerPromises);
      results.forEach(({ courseId, count }) => {
        counts[courseId] = count;
      });

      setLearnerCounts(counts);
    } catch (error) {
      console.error("Failed to fetch learner counts:", error);
    }
  }, []);

  const fetchCourses = useCallback(
    async (
      page: number,
      search = debouncedSearch,
      status = statusFilter,
      updatedStart = updatedStartDate,
      updatedEnd = updatedEndDate
    ) => {
      setIsLoading(true);

      try {
        const updatedFrom = updatedStart
          ? format(updatedStart, "yyyy-MM-dd")
          : undefined;
        const updatedTo = updatedEnd
          ? format(updatedEnd, "yyyy-MM-dd")
          : undefined;

        const response = await apiClient.getCourses({
          search: search || undefined,
          status: status !== "all" ? status : undefined,
          page,
          limit: PAGE_SIZE,
          updatedFrom,
          updatedTo,
        });

        const coursesData = response?.courses ?? [];
        setCourses(coursesData);
        setTotalCoursesCount(response?.total ?? coursesData.length);
        const computedTotalPages =
          response?.totalPages ??
          Math.max(
            1,
            Math.ceil((response?.total ?? coursesData.length) / PAGE_SIZE)
          );
        setTotalPages(computedTotalPages);
        
        // Fetch batch and learner counts for the displayed courses
        if (coursesData.length > 0) {
          const courseIds = coursesData.map((c) => c.id);
          fetchBatchCounts(courseIds);
          fetchLearnerCounts(courseIds);
        }
      } catch (error) {
        console.error("Failed to fetch courses:", error);
        toast.error("Failed to load courses. Please try again.");
        setCourses([]);
        setTotalCoursesCount(0);
        setTotalPages(1);
      } finally {
        setIsLoading(false);
      }
    },
    [debouncedSearch, statusFilter, updatedStartDate, updatedEndDate, fetchBatchCounts, fetchLearnerCounts]
  );

  const fetchCourseStats = useCallback(async () => {
    try {
      const [publishedResponse, draftResponse] = await Promise.all([
        apiClient.getCourses({ status: "published", page: 1, limit: 1 }),
        apiClient.getCourses({ status: "draft", page: 1, limit: 1 }),
      ]);

      const publishedTotal =
        publishedResponse.total ?? publishedResponse.courses.length;
      const draftTotal = draftResponse.total ?? draftResponse.courses.length;

      setPublishedCount(publishedTotal);
      setDraftCount(draftTotal);
    } catch (error) {
      console.error("Failed to fetch course statistics:", error);
    }
  }, []);

  // Filter courses by category (client-side)
  const filteredCourses = useMemo(() => {
    if (categoryFilter === "all") {
      return courses;
    }
    return courses.filter((course) => course.category === categoryFilter);
  }, [courses, categoryFilter]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setCurrentPage(1);
    }, 400);

    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, categoryFilter, updatedRangeKey]);

  useEffect(() => {
    fetchCourses(currentPage);
  }, [currentPage, fetchCourses]);

  useEffect(() => {
    fetchCourseStats();
  }, [fetchCourseStats]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) {
      return;
    }
    setCurrentPage(page);
  };

  const startIndex =
    totalCoursesCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endIndex =
    totalCoursesCount === 0
      ? 0
      : Math.min(startIndex + courses.length - 1, totalCoursesCount);

  const handleCreateCourse = () => {
    setShowCreateDialog(true);
  };

  const handleEditCourse = (course: Course) => {
    setSelectedCourse(course);
    setShowEditDialog(true);
  };

  const handleDeleteCourse = (course: Course) => {
    setSelectedCourse(course);
    setShowDeleteDialog(true);
  };

  const getDateInputValue = (date?: Date) =>
    date ? format(date, "yyyy-MM-dd") : "";

  const handleUpdatedStartChange = (value: string) => {
    setUpdatedStartDate(value ? new Date(`${value}T00:00:00`) : undefined);
  };

  const handleUpdatedEndChange = (value: string) => {
    setUpdatedEndDate(value ? new Date(`${value}T23:59:59`) : undefined);
  };

  const clearUpdatedStart = () => setUpdatedStartDate(undefined);
  const clearUpdatedEnd = () => setUpdatedEndDate(undefined);

  const handleViewCourse = (course: Course) => {
    window.location.href = `/admin/courses/${course.id}`;
  };


  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Course Management</h1>
          <p className="text-muted-foreground mt-1">
            Create, manage, and organize your educational content
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <Button onClick={handleCreateCourse} className="border-primary">
            <Plus className="h-4 w-4 mr-2" />
            Create Course
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <BookOpen className="h-8 w-8 text-primary" />
              <div>
                <div className="text-2xl font-bold">{totalCoursesCount}</div>
                <p className="text-xs text-muted-foreground">Total Courses</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <CalendarIcon className="h-8 w-8 text-accent" />
              <div>
                <div className="text-2xl font-bold">{publishedCount}</div>
                <p className="text-xs text-muted-foreground">Published</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-panel border-warning/10">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Edit className="h-8 w-8 text-warning" />
              <div>
                <div className="text-2xl font-bold">{draftCount}</div>
                <p className="text-xs text-muted-foreground">Drafts</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search */}
      <Card className="glass-panel border-primary/10">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Courses</CardTitle>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search courses..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 w-64 bg-surface-100 border-border/50 focus:border-primary/50"
                />
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Filter className="h-4 w-4 mr-2" />
                    Status: {statusFilter === "all" ? "All" : statusFilter}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="glass-panel border-border/50"
                >
                  <DropdownMenuLabel>Filter by Status</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setStatusFilter("all")}>
                    All Courses
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setStatusFilter("published")}
                  >
                    Published
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setStatusFilter("draft")}>
                    Draft
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setStatusFilter("archived")}>
                    Archived
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Filter className="h-4 w-4 mr-2" />
                    Category: {categoryFilter === "all" ? "All" : categoryFilter}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="glass-panel border-border/50"
                >
                  <DropdownMenuLabel>Filter by Category</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setCategoryFilter("all")}>
                    All Categories
                  </DropdownMenuItem>
                  {COURSE_CATEGORIES.map((category) => (
                    <DropdownMenuItem
                      key={category}
                      onClick={() => setCategoryFilter(category)}
                    >
                      {category}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Updated on or after
                </label>
                <div className="flex items-center gap-2 bg-surface-100 border border-border/50 rounded-md px-2 py-1">
                  <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                  <Input
                    type="date"
                    value={getDateInputValue(updatedStartDate)}
                    onChange={(event) =>
                      handleUpdatedStartChange(event.target.value)
                    }
                    className="w-[150px] border-0 bg-transparent px-0 text-sm focus-visible:ring-0 focus-visible:outline-none"
                    aria-label="Updated on or after"
                  />
                  {updatedStartDate && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1 text-xs"
                      onClick={clearUpdatedStart}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Updated on or before
                </label>
                <div className="flex items-center gap-2 bg-surface-100 border border-border/50 rounded-md px-2 py-1">
                  <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                  <Input
                    type="date"
                    value={getDateInputValue(updatedEndDate)}
                    onChange={(event) =>
                      handleUpdatedEndChange(event.target.value)
                    }
                    className="w-[150px] border-0 bg-transparent px-0 text-sm focus-visible:ring-0 focus-visible:outline-none"
                    aria-label="Updated on or before"
                  />
                  {updatedEndDate && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1 text-xs"
                      onClick={clearUpdatedEnd}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-16 bg-surface-100 rounded animate-pulse"
                />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Learners</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCourses.map((course) => (
                  <TableRow key={course.id} className="hover:bg-surface-100/50">
                    <TableCell>
                      <div className="space-y-1">
                        <div className="font-medium text-foreground">
                          {course.title}
                        </div>
                        <div className="text-xs text-muted-foreground line-clamp-1">
                          {course.description || "No description available"}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {batchCounts[course.id] ?? 0}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {learnerCounts[course.id] ?? 0}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {(course as any).category || '-'}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          statusColors[
                            course.status as keyof typeof statusColors
                          ]
                        }
                      >
                        {course.status
                          ? course.status.charAt(0).toUpperCase() +
                            course.status.slice(1)
                          : "Unknown"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          levelColors[
                            course.level as keyof typeof levelColors
                          ] ||
                          "bg-muted/10 text-muted-foreground border-muted/20"
                        }
                      >
                        {course.level
                          ? course.level.charAt(0).toUpperCase() +
                            course.level.slice(1)
                          : "Not Set"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(course.updatedAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="glass-panel border-border/50"
                        >
                          <DropdownMenuItem
                            onClick={() => handleViewCourse(course)}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            View
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleEditCourse(course)}
                          >
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleDeleteCourse(course)}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredCourses.length === 0 && !isLoading && (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center">
                      <div className="text-muted-foreground">
                        {searchQuery || statusFilter !== "all" || categoryFilter !== "all"
                          ? "No courses match your search criteria"
                          : "No courses found. Create your first course to get started."}
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {totalCoursesCount > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {totalCoursesCount === 0 ? 0 : `${startIndex}-${endIndex}`}{" "}
            of {totalCoursesCount} courses
          </p>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            <span className="text-sm">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Dialogs and Drawers */}
      <CreateCourseDialog
        open={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        onSuccess={() => {
          setShowCreateDialog(false);
          setCurrentPage(1);
          fetchCourses(1);
          fetchCourseStats();
        }}
      />

      <EditCourseDialog
        open={showEditDialog}
        course={selectedCourse}
        onClose={() => {
          setShowEditDialog(false);
          setSelectedCourse(null);
        }}
        onSuccess={async () => {
          setShowEditDialog(false);
          setSelectedCourse(null);
          await fetchCourses(currentPage);
          fetchCourseStats();
        }}
      />

      <DeleteCourseDialog
        open={showDeleteDialog}
        course={selectedCourse}
        onClose={() => {
          setShowDeleteDialog(false);
          setSelectedCourse(null);
        }}
        onSuccess={async () => {
          setShowDeleteDialog(false);
          setSelectedCourse(null);
          await fetchCourses(currentPage);
          fetchCourseStats();
        }}
      />
    </div>
  );
}
