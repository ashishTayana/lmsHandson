"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
  Plus,
  Search,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  Users,
  Calendar as CalendarIcon,
  GraduationCap,
  Filter,
  UserPlus,
  Clock,
} from "lucide-react";
import { apiClient, Batch, BatchStats } from "@/lib/api-client";
import { toast } from "sonner";
import { BatchDrawer } from "@/components/admin/batches/batch-drawer";
import { LearnerDrawer } from "@/components/admin/batches/learner-drawer";
import { DeleteBatchDialog } from "@/components/admin/batches/delete-batch-dialog";
import { format } from "date-fns";

// Using imported Batch interface from api-client
// Local interface extensions
interface BatchWithComputedFields extends Batch {
  // Computed fields for display
  courseName: string;
  instructorName: string;
  studentCount: number;
  maxStudents: number;
}

const statusColors = {
  active: "bg-success/10 text-success border-success/20",
  inactive: "bg-warning/10 text-warning border-warning/20",
  completed: "bg-primary/10 text-primary border-primary/20",
  cancelled: "bg-destructive/10 text-destructive border-destructive/20",
};

const PAGE_SIZE = 10;

export default function BatchesPage() {
  const [batches, setBatches] = useState<BatchWithComputedFields[]>([]);
  const [batchStats, setBatchStats] = useState<BatchStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalBatches, setTotalBatches] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);
  const [showBatchDrawer, setShowBatchDrawer] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showLearnerDrawer, setShowLearnerDrawer] = useState(false);
  const [createdStartDate, setCreatedStartDate] = useState<Date | undefined>(
    undefined
  );
  const [createdEndDate, setCreatedEndDate] = useState<Date | undefined>(
    undefined
  );

  const createdRangeKey = useMemo(
    () =>
      [
        createdStartDate?.toISOString() ?? "",
        createdEndDate?.toISOString() ?? "",
      ].join("|"),
    [createdStartDate, createdEndDate]
  );

  const router = useRouter();
  const searchParams = useSearchParams();

  const fetchBatches = useCallback(
    async (
      page: number,
      search = debouncedSearch,
      status = statusFilter,
      createdStart = createdStartDate,
      createdEnd = createdEndDate
    ) => {
      try {
        setIsLoading(true);
        const createdFrom = createdStart
          ? format(createdStart, "yyyy-MM-dd")
          : undefined;
        const createdTo = createdEnd
          ? format(createdEnd, "yyyy-MM-dd")
          : undefined;

        const batchResponse = await apiClient.getBatches({
          search: search || undefined,
          ...(status !== "all" && { status }),
          page,
          limit: PAGE_SIZE,
          createdFrom,
          createdTo,
        });

        const batchesWithComputedFields = (batchResponse?.data ?? []).map(
          (batch) => ({
            ...batch,
            courseName: batch.course?.title || "Unknown Course",
            instructorName: batch.instructor?.name || "No Instructor",
            studentCount: batch.currentEnrollments || 0,
            maxStudents: batch.maxEnrollments,
          })
        );

        setBatches(batchesWithComputedFields);
        setTotalBatches(
          batchResponse?.total ?? batchesWithComputedFields.length
        );
        const computedTotalPages =
          batchResponse?.totalPages ??
          Math.max(
            1,
            Math.ceil(
              (batchResponse?.total ?? batchesWithComputedFields.length) /
                PAGE_SIZE
            )
          );
        setTotalPages(computedTotalPages);
      } catch (error) {
        console.error("Failed to fetch batches:", error);
        toast.error(
          "Failed to load batches. Please check your connection and try again."
        );
        setBatches([]);
        setTotalBatches(0);
        setTotalPages(1);
      } finally {
        setIsLoading(false);
      }
    },
    [
      debouncedSearch,
      statusFilter,
      createdStartDate,
      createdEndDate,
    ]
  );

  const fetchBatchStats = useCallback(async () => {
    try {
      const statsResponse = await apiClient.getBatchStats();
      setBatchStats(statsResponse);
    } catch (error) {
      console.error("Failed to fetch batch statistics:", error);
      setBatchStats(null);
    }
  }, []);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setCurrentPage(1);
    }, 400);

    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, createdRangeKey]);

  useEffect(() => {
    fetchBatches(currentPage);
  }, [currentPage, fetchBatches]);

  useEffect(() => {
    fetchBatchStats();
  }, [fetchBatchStats]);

  // Handle edit mode from URL params
  useEffect(() => {
    const editParam = searchParams.get("edit");
    if (editParam && batches.length > 0) {
      const batchToEdit = batches.find((b) => b.id === editParam);
      if (batchToEdit) {
        handleEditBatch(batchToEdit);
        // Clean up URL without causing re-render
        router.replace("/admin/batches", { scroll: false });
      }
    }
  }, [batches, searchParams, router]);

  const handleCreateBatch = () => {
    setEditingBatch(null);
    setShowBatchDrawer(true);
  };

  const handleEditBatch = (batch: BatchWithComputedFields) => {
    setEditingBatch(batch);
    setShowBatchDrawer(true);
  };

  const handleDeleteBatch = (batch: BatchWithComputedFields) => {
    setSelectedBatch(batch);
    setShowDeleteDialog(true);
  };

  const handleManageStudents = (batch: BatchWithComputedFields) => {
    setSelectedBatch(batch);
    setShowLearnerDrawer(true);
  };

  const handleDrawerSuccess = async () => {
    const shouldResetPage = !editingBatch;
    setShowBatchDrawer(false);
    setEditingBatch(null);

    if (shouldResetPage) {
      setCurrentPage(1);
      await fetchBatches(1);
    } else {
      await fetchBatches(currentPage);
    }

    fetchBatchStats();
  };

  const handleLearnerDrawerSuccess = async () => {
    setShowLearnerDrawer(false);
    setSelectedBatch(null);
    await fetchBatches(currentPage);
    fetchBatchStats();
  };

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) {
      return;
    }
    setCurrentPage(page);
  };

  const startIndex = totalBatches === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endIndex =
    totalBatches === 0
      ? 0
      : Math.min(startIndex + batches.length - 1, totalBatches);

  const handleViewBatch = (batch: BatchWithComputedFields) => {
    // Navigate to batch detail page instead of showing toast
    window.location.href = `/admin/batches/${batch.id}`;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "active":
        return <Clock className="h-3 w-3" />;
      case "completed":
        return <GraduationCap className="h-3 w-3" />;
      case "inactive":
        return <Users className="h-3 w-3" />;
      case "cancelled":
        return <Trash2 className="h-3 w-3" />;
      default:
        return <Clock className="h-3 w-3" />;
    }
  };

  const getDateInputValue = (date?: Date) =>
    date ? format(date, "yyyy-MM-dd") : "";

  const handleCreatedStartChange = (value: string) => {
    setCreatedStartDate(value ? new Date(`${value}T00:00:00`) : undefined);
  };

  const handleCreatedEndChange = (value: string) => {
    setCreatedEndDate(value ? new Date(`${value}T23:59:59`) : undefined);
  };

  const clearCreatedStart = () => setCreatedStartDate(undefined);
  const clearCreatedEnd = () => setCreatedEndDate(undefined);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Batch Management</h1>
          <p className="text-muted-foreground mt-1">
            Organize students into learning groups and manage their progress
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <Button
            onClick={handleCreateBatch}
            className="bg-primary hover:bg-primary/90"
          >
            <Plus className="h-4 w-4 mr-2" />
            Create Batch
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <GraduationCap className="h-8 w-8 text-primary" />
              <div>
                <div className="text-2xl font-bold">
                  {batchStats?.totalBatches ?? totalBatches}
                </div>
                <p className="text-xs text-muted-foreground">Total Batches</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Users className="h-8 w-8 text-success" />
              <div>
                <div className="text-2xl font-bold">
                  {batchStats?.totalStudents ??
                    batches.reduce(
                      (sum, batch) => sum + (batch.enrollmentCount || 0),
                      0
                    )}
                </div>
                <p className="text-xs text-muted-foreground">Total Learners</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Clock className="h-8 w-8 text-accent" />
              <div>
                <div className="text-2xl font-bold">
                  {batchStats?.activeBatches ??
                    batches.filter((b) => b.status === "active").length}
                </div>
                <p className="text-xs text-muted-foreground">Active Batches</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-panel border-warning/10">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <CalendarIcon className="h-8 w-8 text-warning" />
              <div>
                <div className="text-2xl font-bold">
                  {batchStats?.completedBatches ??
                    batches.filter((b) => b.status === "completed").length}
                </div>
                <p className="text-xs text-muted-foreground">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search */}
      <Card className="glass-panel border-primary/10">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Student Batches</CardTitle>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search batches, courses, or instructors..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 w-72 bg-surface-100 border-border/50 focus:border-primary/50"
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
                    All Batches
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setStatusFilter("active")}>
                    Active
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setStatusFilter("inactive")}>
                    Inactive
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setStatusFilter("completed")}
                  >
                    Completed
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setStatusFilter("cancelled")}
                  >
                    Cancelled
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Created on or after
                </label>
                <div className="flex items-center gap-2 bg-surface-100 border border-border/50 rounded-md px-2 py-1">
                  <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                  <Input
                    type="date"
                    value={getDateInputValue(createdStartDate)}
                    onChange={(event) =>
                      handleCreatedStartChange(event.target.value)
                    }
                    className="w-[160px] border-0 bg-transparent px-0 text-sm focus-visible:ring-0 focus-visible:outline-none"
                    aria-label="Created after"
                  />
                  {createdStartDate && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1 text-xs"
                      onClick={clearCreatedStart}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Created on or before
                </label>
                <div className="flex items-center gap-2 bg-surface-100 border border-border/50 rounded-md px-2 py-1">
                  <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                  <Input
                    type="date"
                    value={getDateInputValue(createdEndDate)}
                    onChange={(event) =>
                      handleCreatedEndChange(event.target.value)
                    }
                    className="w-[160px] border-0 bg-transparent px-0 text-sm focus-visible:ring-0 focus-visible:outline-none"
                    aria-label="Created before"
                  />
                  {createdEndDate && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1 text-xs"
                      onClick={clearCreatedEnd}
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
                  <TableHead>Batch</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.map((batch) => (
                  <TableRow key={batch.id} className="hover:bg-surface-100/50">
                    <TableCell>
                      <div className="space-y-1">
                        <div className="font-medium text-foreground">
                          {batch.name}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {batch.location && `📍 ${batch.location}`}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">
                      {batch.courseName}
                    </TableCell>
                    <TableCell>{batch.instructorName}</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          statusColors[
                            batch.status as keyof typeof statusColors
                          ] || statusColors.active
                        }
                      >
                        {getStatusIcon(batch.status)}
                        <span className="ml-1">{batch.status}</span>
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-1">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        <span>
                          {batch.studentCount || batch.enrollmentCount || 0}/
                          {batch.maxStudents || batch.maxEnrollments || 25}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-48">
                      <div className="truncate">
                        {batch.schedule || "Not scheduled"}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {batch.createdAt
                        ? format(new Date(batch.createdAt), "dd MMM yyyy")
                        : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(batch.startDate).toLocaleDateString()} -{" "}
                      {new Date(batch.endDate).toLocaleDateString()}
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
                            onClick={() => handleViewBatch(batch)}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleManageStudents(batch)}
                          >
                            <UserPlus className="mr-2 h-4 w-4" />
                            Manage Learners
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleEditBatch(batch)}
                          >
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleDeleteBatch(batch)}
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
                {batches.length === 0 && !isLoading && (
                  <TableRow>
                    <TableCell colSpan={9} className="h-24 text-center">
                      <div className="text-muted-foreground">
                        {searchQuery || statusFilter !== "all"
                          ? "No batches match your search criteria"
                          : "No batches found. Create your first batch to get started."}
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {totalBatches > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {totalBatches === 0 ? 0 : `${startIndex}-${endIndex}`} of{" "}
            {totalBatches} batches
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

      {/* Drawers and Dialogs */}
      <BatchDrawer
        open={showBatchDrawer}
        batch={editingBatch}
        onClose={() => {
          setShowBatchDrawer(false);
          setEditingBatch(null);
        }}
        onSuccess={handleDrawerSuccess}
      />

      <LearnerDrawer
        open={showLearnerDrawer}
        batch={selectedBatch as any}
        onClose={() => {
          setShowLearnerDrawer(false);
          setSelectedBatch(null);
        }}
        onSuccess={handleLearnerDrawerSuccess}
      />

      <DeleteBatchDialog
        open={showDeleteDialog}
        batch={selectedBatch as any}
        onClose={() => {
          setShowDeleteDialog(false);
          setSelectedBatch(null);
        }}
        onSuccess={async () => {
          setShowDeleteDialog(false);
          setSelectedBatch(null);
          await fetchBatches(currentPage);
          fetchBatchStats();
        }}
      />
    </div>
  );
}
