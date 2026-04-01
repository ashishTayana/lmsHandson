"use client";

import React, { useMemo, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowRight, Loader2, RefreshCcw, Search, Users } from "lucide-react";
import {
  apiClient,
  UserRole,
  UserJoinedBy,
  UserJoiningStatus,
} from "@/lib/api-client";
import { formatInvitationStatus, formatJoinedBy } from "@/lib/learner-status";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { AddLearnerDialog } from "./add-learner-dialog";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/error";

interface LearnerListItem {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  createdAt: string;
  joinedBy?: UserJoinedBy | null;
  joiningStatus?: UserJoiningStatus | null;
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
});

export function LearnerDirectoryTable({
  basePath = "/admin/learners",
}: {
  basePath?: string;
}) {
  const router = useRouter();
  const [learners, setLearners] = useState<LearnerListItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [resendingLearnerId, setResendingLearnerId] = useState<string | null>(
    null
  );

  const fetchLearners = useCallback(async () => {
    const response = await apiClient.getUsers({ role: UserRole.LEARNER });
    return (response.users || []).map((user) => ({
      id: user.id,
      name: user.name || "Unknown Learner",
      email: user.email,
      phone: user.phone ?? null,
      createdAt: user.createdAt,
      joinedBy: user.joinedBy,
      joiningStatus: user.joiningStatus ?? null,
    }));
  }, []);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    (async () => {
      try {
        const items = await fetchLearners();
        if (isMounted) setLearners(items);
      } catch (err) {
        console.error("[LearnerDirectoryTable] Failed to load learners", err);
        if (isMounted) setLearners([]);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [fetchLearners]);

  const handleRefreshLearners = useCallback(async () => {
    try {
      setIsLoading(true);
      const items = await fetchLearners();
      setLearners(items);
    } catch (err) {
      console.error("[LearnerDirectoryTable] Failed to refresh learners", err);
    } finally {
      setIsLoading(false);
    }
  }, [fetchLearners]);

  const handleResendInvitation = useCallback(
    async (learnerId: string) => {
      setResendingLearnerId(learnerId);
      try {
        await apiClient.resendLearnerInvitation(learnerId);
        toast.success("Invitation email resent successfully.");
        await handleRefreshLearners();
      } catch (error) {
        console.error(
          "[LearnerDirectoryTable] Failed to resend invitation",
          error
        );
        toast.error(getApiErrorMessage(error));
      } finally {
        setResendingLearnerId((current) =>
          current === learnerId ? null : current
        );
      }
    },
    [handleRefreshLearners]
  );

  const filteredLearners = useMemo(() => {
    if (!searchTerm.trim()) {
      return learners;
    }

    const lower = searchTerm.toLowerCase();
    return learners.filter(
      (learner) =>
        learner.name.toLowerCase().includes(lower) ||
        learner.email.toLowerCase().includes(lower) ||
        (learner.phone ?? "").toLowerCase().includes(lower)
    );
  }, [learners, searchTerm]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm]);

  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(filteredLearners.length / pageSize));
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [filteredLearners, pageSize, page]);

  const handleRowClick = (learnerId: string) => {
    router.push(`${basePath}/${learnerId}`);
  };

  const totalPages = Math.max(1, Math.ceil(filteredLearners.length / pageSize));
  const pageStartIndex = (page - 1) * pageSize;
  const pageEndIndex = Math.min(
    pageStartIndex + pageSize,
    filteredLearners.length
  );
  const pageItems = filteredLearners.slice(pageStartIndex, pageEndIndex);

  const handlePageSizeChange = (value: string) => {
    const nextSize = Number(value) || 25;
    setPageSize(nextSize);
    setPage(1);
  };

  const handlePrev = () => setPage((prev) => Math.max(1, prev - 1));
  const handleNext = () => setPage((prev) => Math.min(totalPages, prev + 1));

  let content: React.ReactNode;
  if (isLoading) {
    content = (
      <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
        <p>Loading learners…</p>
      </div>
    );
  } else if (!filteredLearners.length) {
    content = (
      <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
        <Users className="h-8 w-8" />
        <p>No learners found. Try adjusting your search.</p>
      </div>
    );
  } else {
    content = (
      <div className="space-y-4">
        <div className="overflow-x-auto px-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[18%]">Name</TableHead>
                <TableHead className="w-[18%]">Email</TableHead>
                <TableHead className="w-[18%]">Phone</TableHead>
                <TableHead className="w-[14%] whitespace-nowrap">
                  Joined By
                </TableHead>
                <TableHead className="w-[14%] whitespace-nowrap">
                  Invitation Status
                </TableHead>
                <TableHead className="w-[14%] whitespace-nowrap">
                  Joined
                </TableHead>
                <TableHead className="w-[140px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageItems.map((learner) => (
                <TableRow
                  key={learner.id}
                  className="cursor-pointer transition-colors hover:bg-muted/50"
                  onClick={() => handleRowClick(learner.id)}
                >
                  <TableCell className="font-medium">{learner.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {learner.email}
                  </TableCell>
                  <TableCell>{learner.phone || "—"}</TableCell>
                  <TableCell>{formatJoinedBy(learner.joinedBy)}</TableCell>
                  <TableCell>
                    {formatInvitationStatus(
                      learner.joinedBy,
                      learner.joiningStatus
                    )}
                  </TableCell>
                  <TableCell>
                    {dateFormatter.format(new Date(learner.createdAt))}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {learner.joinedBy === UserJoinedBy.INVITATION &&
                        learner.joiningStatus ===
                          UserJoiningStatus.INVITATION_SENT && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="hover:bg-primary/10 hover:text-primary"
                            disabled={resendingLearnerId === learner.id}
                            onClick={(event) => {
                              event.stopPropagation();
                              handleResendInvitation(learner.id);
                            }}
                          >
                            {resendingLearnerId === learner.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <RefreshCcw className="h-4 w-4" />
                            )}
                            <span className="sr-only">Resend invitation</span>
                          </Button>
                        )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="hover:bg-primary/10 hover:text-primary"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleRowClick(learner.id);
                        }}
                      >
                        <ArrowRight className="h-4 w-4" />
                        <span className="sr-only">View learner profile</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-col gap-3 border-t border-border/60 px-4 pt-4 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
          <div>
            Showing {filteredLearners.length === 0 ? 0 : pageStartIndex + 1}–
            {pageEndIndex} of {filteredLearners.length} learners
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Label
                htmlFor="page-size"
                className="text-xs uppercase tracking-wide text-muted-foreground"
              >
                Rows
              </Label>
              <Select
                value={String(pageSize)}
                onValueChange={handlePageSizeChange}
              >
                <SelectTrigger id="page-size" className="h-8 w-[90px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[10, 25, 50, 100].map((option) => (
                    <SelectItem key={option} value={String(option)}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrev}
                disabled={page === 1}
              >
                Prev
              </Button>
              <span className="text-xs font-medium text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleNext}
                disabled={page === totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="shadow-sm border-muted/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-semibold">
            <Users className="h-5 w-5 text-primary" />
            Learners
          </CardTitle>
          <CardDescription>
            Review all learners enrolled across batches and drill down into
            individual progress.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative sm:max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search by name, email, or phone"
                className="pl-9"
              />
            </div>
            <Button onClick={() => setIsAddDialogOpen(true)}>
              Add Learner
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-sm border-muted/40">
        <CardContent className="p-0">{content}</CardContent>
      </Card>

      <AddLearnerDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        onSuccess={handleRefreshLearners}
      />
    </div>
  );
}

export default LearnerDirectoryTable;
