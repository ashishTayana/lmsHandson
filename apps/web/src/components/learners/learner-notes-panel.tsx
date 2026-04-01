'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import {
  LearnerNote,
  LearnerNoteAttachment,
  LearnerNotesResponse,
  apiClient,
} from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  ExternalLink,
  FileText,
  ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

interface LearnerNotesPanelProps {
  learnerId: string;
}

type NoteDialogMode = 'create' | 'edit';

interface PendingUpload {
  id: string;
  file: File;
  progress: number;
  error?: string;
}

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];
const ACCEPTED_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
];
const FILE_SIZE_LIMIT = 25 * 1024 * 1024;

function formatTimestamp(value: string) {
  try {
    return formatDistanceToNow(new Date(value), { addSuffix: true });
  } catch (error) {
    return value;
  }
}

function truncate(text: string, limit: number) {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).trimEnd()}…`;
}

export function LearnerNotesPanel({ learnerId }: LearnerNotesPanelProps) {
  const [notesData, setNotesData] = useState<LearnerNotesResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [dialogMode, setDialogMode] = useState<NoteDialogMode>('create');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogNote, setDialogNote] = useState<LearnerNote | null>(null);
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());
  const [previewAttachment, setPreviewAttachment] = useState<{
    attachment: LearnerNoteAttachment;
    note: LearnerNote;
  } | null>(null);
  const [notePendingDelete, setNotePendingDelete] = useState<LearnerNote | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadNotes = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await apiClient.getLearnerNotes(learnerId, { page, limit });
      setNotesData(data);
    } catch (error) {
      console.error('[LearnerNotesPanel] failed to load notes', error);
      toast.error('Unable to load learner notes. Please try again.');
      setNotesData({ data: [], total: 0, page, limit, totalPages: 1 });
    } finally {
      setIsLoading(false);
    }
  }, [learnerId, page, limit]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleDialogClose = () => {
    setDialogOpen(false);
    setDialogNote(null);
  };

  const handleNoteCompleted = useCallback(
    async (savedNote: LearnerNote, context: { mode: NoteDialogMode }) => {
      handleDialogClose();

      setNotesData((previous) => {
        if (!previous) {
          return {
            data: [savedNote],
            total: 1,
            page: 1,
            limit,
            totalPages: 1,
          };
        }

        if (context.mode === 'create' && previous.page === 1) {
          const merged = [savedNote, ...previous.data.filter((noteItem) => noteItem.id !== savedNote.id)];
          const trimmed = merged.slice(0, limit);
          const total = previous.total + 1;
          const totalPages = Math.max(1, Math.ceil(total / limit));
          return { ...previous, data: trimmed, total, totalPages };
        }

        if (context.mode === 'edit') {
          const updatedData = previous.data.map((noteItem) =>
            noteItem.id === savedNote.id ? savedNote : noteItem
          );
          return { ...previous, data: updatedData };
        }

        return previous;
      });

      if (context.mode === 'create' && page !== 1) {
        setPage(1);
        return;
      }

      await loadNotes();
    },
    [handleDialogClose, limit, loadNotes, page],
  );

  const handleOpenCreate = () => {
    setDialogMode('create');
    setDialogNote(null);
    setDialogOpen(true);
  };

  const handleOpenEdit = (note: LearnerNote) => {
    setDialogMode('edit');
    setDialogNote(note);
    setDialogOpen(true);
  };

  const handleToggleExpand = (noteId: string) => {
    setExpandedNotes((prev) => {
      const next = new Set(prev);
      if (next.has(noteId)) {
        next.delete(noteId);
      } else {
        next.add(noteId);
      }
      return next;
    });
  };

  const notes = notesData?.data ?? [];
  const total = notesData?.total ?? 0;
  const totalPages = notesData?.totalPages ?? 1;

  const handleDeleteNote = async () => {
    if (!notePendingDelete) return;
    setIsDeleting(true);
    try {
      await apiClient.deleteLearnerNote(learnerId, notePendingDelete.id);
      toast.success('Note deleted successfully.');
      await loadNotes();
    } catch (error) {
      console.error('[LearnerNotesPanel] failed to delete note', error);
      toast.error('Unable to delete note. Please try again.');
    } finally {
      setIsDeleting(false);
      setNotePendingDelete(null);
    }
  };

  const paginationSummary = useMemo(() => {
    if (!total) {
      return 'No notes recorded yet';
    }
    const start = (page - 1) * limit + 1;
    const end = Math.min(start + limit - 1, total);
    return `Showing ${start}–${end} of ${total} notes`;
  }, [page, limit, total]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Notes</h2>
          <p className="text-sm text-muted-foreground">
            Capture coaching updates, handover context, and follow-up actions for this learner.
          </p>
        </div>
        <Button onClick={handleOpenCreate} size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Add Note
        </Button>
      </div>

      <Card className="border-muted/40">
        <CardHeader className="flex flex-col gap-2 border-b border-border/60 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Learner Notes</CardTitle>
            <CardDescription>{paginationSummary}</CardDescription>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Label htmlFor="notes-page-size" className="text-xs uppercase tracking-wide">Rows</Label>
            <Select
              value={String(limit)}
              onValueChange={(value) => {
                setLimit(Number(value));
                setPage(1);
              }}
            >
              <SelectTrigger id="notes-page-size" className="h-8 w-20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
              <p>Loading notes…</p>
            </div>
          ) : notes.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
              <FileText className="h-7 w-7" />
              <p>No notes yet. Add your first note to start tracking interactions.</p>
            </div>
          ) : (
            <div className="space-y-4 p-4">
              {notes.map((note) => {
                const isExpanded = expandedNotes.has(note.id);
                const truncatedDescription = truncate(note.noteDescription, 220);
                return (
                  <Card key={note.id} className="border border-border/40 shadow-sm">
                    <CardHeader className="flex flex-col gap-3 border-b border-border/40 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="outline" className="border-primary/30 bg-primary/5 text-primary">
                            {note.createdByName ? `Added by ${note.createdByName}` : 'Admin note'}
                          </Badge>
                          <span>Created {formatTimestamp(note.createdAt)}</span>
                        </div>
                        <p className={isExpanded ? 'whitespace-pre-wrap text-sm leading-relaxed' : 'whitespace-pre-wrap text-sm leading-relaxed line-clamp-4'}>
                          {isExpanded ? note.noteDescription : truncatedDescription}
                        </p>
                        {note.noteDescription.length > 220 && (
                          <Button variant="link" size="sm" className="h-auto px-0" onClick={() => handleToggleExpand(note.id)}>
                            {isExpanded ? 'Show less' : 'Read more'}
                          </Button>
                        )}
                      </div>
                      <div className="flex flex-shrink-0 items-center gap-2">
                        <Button variant="outline" size="icon" onClick={() => handleOpenEdit(note)}>
                          <Pencil className="h-4 w-4" />
                          <span className="sr-only">Edit note</span>
                        </Button>
                        <Button variant="outline" size="icon" onClick={() => setNotePendingDelete(note)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                          <span className="sr-only">Delete note</span>
                        </Button>
                      </div>
                    </CardHeader>
                    {note.attachments.length > 0 && (
                      <CardContent className="space-y-3 py-4">
                        <div className="text-sm font-medium">Attachments</div>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {note.attachments.map((attachment) => {
                            const isImage = attachment.contentType.startsWith('image/');
                            return (
                              <button
                                key={attachment.key}
                                type="button"
                                onClick={() => {
                                  if (isImage) {
                                    setPreviewAttachment({ attachment, note });
                                  } else {
                                    window.open(attachment.url, '_blank', 'noopener');
                                  }
                                }}
                                className="group flex items-center justify-between gap-3 rounded-md border border-border/40 bg-muted/30 p-3 text-left text-sm transition hover:border-primary/40 hover:bg-primary/5"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span className="flex h-9 w-9 items-center justify-center rounded-md border border-border/40 bg-background">
                                    {isImage ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-foreground">{attachment.name}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {(attachment.size / 1024).toFixed(0)} KB • {attachment.contentType.split('/').pop()}
                                    </p>
                                  </div>
                                </div>
                                <ExternalLink className="h-4 w-4 flex-shrink-0 text-muted-foreground transition group-hover:text-primary" />
                              </button>
                            );
                          })}
                        </div>
                      </CardContent>
                    )}
                  </Card>
                );
              })}

              <div className="flex flex-col gap-3 border-t border-border/60 pt-4 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
                <div>{paginationSummary}</div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    disabled={page === 1}
                  >
                    <ArrowLeft className="mr-1 h-4 w-4" /> Prev
                  </Button>
                  <span className="text-xs font-medium text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                    disabled={page >= totalPages}
                  >
                    Next <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <NoteDialog
        learnerId={learnerId}
        mode={dialogMode}
        note={dialogNote}
        open={dialogOpen}
        onClose={handleDialogClose}
        onCompleted={handleNoteCompleted}
      />

      <PreviewDialog
        data={previewAttachment}
        onOpenChange={(value) => {
          if (!value) {
            setPreviewAttachment(null);
          }
        }}
      />

      <Dialog open={Boolean(notePendingDelete)} onOpenChange={(value) => !value && !isDeleting && setNotePendingDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete note</DialogTitle>
            <DialogDescription>
              This will remove the note and all associated attachments from storage. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={() => setNotePendingDelete(null)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleDeleteNote} disabled={isDeleting}>
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface NoteDialogProps {
  learnerId: string;
  mode: NoteDialogMode;
  note: LearnerNote | null;
  open: boolean;
  onClose: () => void;
  onCompleted: (note: LearnerNote, context: { mode: NoteDialogMode }) => Promise<void> | void;
}

function NoteDialog({ learnerId, mode, note, open, onClose, onCompleted }: NoteDialogProps) {
  const [description, setDescription] = useState('');
  const [existingAttachments, setExistingAttachments] = useState<LearnerNoteAttachment[]>([]);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dialogTitle = mode === 'create' ? 'Add Note' : 'Edit Note';
  const dialogDescription = mode === 'create'
    ? 'Keep track of coaching conversations, escalations, and follow-ups.'
    : 'Update the note content and attachments for this learner.';

  useEffect(() => {
    if (open) {
      setDescription(note?.noteDescription ?? '');
      setExistingAttachments(note?.attachments ?? []);
      setPendingUploads([]);
      setError(null);
    }
  }, [open, note]);

  const handleFileSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;

    const incoming: PendingUpload[] = files.map((file) => {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        toast.error(`${file.name} is not a supported file type.`);
        return null;
      }
      if (file.size > FILE_SIZE_LIMIT) {
        toast.error(`${file.name} exceeds the 25 MB limit.`);
        return null;
      }
      return {
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
        file,
        progress: 0,
      } as PendingUpload;
    }).filter(Boolean) as PendingUpload[];

    if (incoming.length) {
      setPendingUploads((prev) => [...prev, ...incoming]);
    }

    // Reset the input so the same file can be selected again if needed
    event.target.value = '';
  };

  const removeExistingAttachment = (key: string) => {
    setExistingAttachments((prev) => prev.filter((attachment) => attachment.key !== key));
  };

  const removePendingUpload = (id: string) => {
    setPendingUploads((prev) => prev.filter((upload) => upload.id !== id));
  };

  const uploadPendingFiles = async (): Promise<LearnerNoteAttachment[]> => {
    if (!pendingUploads.length) {
      return [];
    }

    const uploaded: LearnerNoteAttachment[] = [];

    for (const upload of pendingUploads) {
      setPendingUploads((prev) => prev.map((item) => (item.id === upload.id ? { ...item, progress: 20 } : item)));

      try {
        const presigned = await apiClient.getGenericUploadUrl(upload.file.name, upload.file.type || 'application/octet-stream', `notes/${learnerId}`);
        setPendingUploads((prev) => prev.map((item) => (item.id === upload.id ? { ...item, progress: 50 } : item)));

        const formData = new FormData();
        Object.entries(presigned.fields).forEach(([key, value]) => {
          formData.append(key, value);
        });
        formData.append('file', upload.file);

        const response = await fetch(presigned.url, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          const message = `Upload failed for ${upload.file.name}`;
          throw new Error(message);
        }

        uploaded.push({
          key: presigned.key,
          url: presigned.publicUrl,
          name: upload.file.name,
          contentType: upload.file.type,
          size: upload.file.size,
        });

        setPendingUploads((prev) => prev.map((item) => (item.id === upload.id ? { ...item, progress: 100 } : item)));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Upload failed';
        setPendingUploads((prev) => prev.map((item) => (item.id === upload.id ? { ...item, progress: 0, error: message } : item)));
        throw err;
      }
    }

    return uploaded;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!description.trim()) {
      setError('Description is required.');
      return;
    }

    setIsSubmitting(true);

    try {
      const newAttachments = await uploadPendingFiles();
      const payload = {
        noteDescription: description.trim(),
        attachments: [...existingAttachments, ...newAttachments],
      };

      let savedNote: LearnerNote;
      if (mode === 'create') {
        savedNote = await apiClient.createLearnerNote(learnerId, payload);
        toast.success('Note added successfully.');
      } else if (note) {
        savedNote = await apiClient.updateLearnerNote(learnerId, note.id, payload);
        toast.success('Note updated successfully.');
      } else {
        throw new Error('Unable to determine note to update.');
      }

      await onCompleted(savedNote, { mode });
    } catch (err) {
      console.error('[NoteDialog] failed to submit note', err);
      toast.error('Unable to save the note. Please try again.');
      setError(err instanceof Error ? err.message : 'Unable to save the note');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !value && !isSubmitting && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>{dialogDescription}</DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <Label htmlFor="note-description">Description</Label>
            <Textarea
              id="note-description"
              value={description}
              minLength={4}
              rows={5}
              placeholder="Capture relevant coaching insights, action items, risks, or next steps."
              onChange={(event) => setDescription(event.target.value)}
              disabled={isSubmitting}
            />
            <p className="text-xs text-muted-foreground">
              Keep notes actionable and professional. Learners do not see these notes.
            </p>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <Label>Attachments</Label>
                <p className="text-xs text-muted-foreground">
                  Optional. Supported formats: images, PDF, Word, Excel, PowerPoint. Max size 25 MB per file.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={ACCEPTED_TYPES.join(',')}
                  className="hidden"
                  onChange={handleFileSelection}
                  disabled={isSubmitting}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSubmitting}
                >
                  <Plus className="mr-2 h-4 w-4" /> Add files
                </Button>
              </div>
            </div>

            {existingAttachments.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Kept attachments</p>
                <div className="space-y-2">
                  {existingAttachments.map((attachment) => (
                    <div
                      key={attachment.key}
                      className="flex items-center justify-between rounded-md border border-border/40 bg-muted/20 px-3 py-2 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Badge variant="secondary" className="flex items-center gap-1">
                          <FileText className="h-3 w-3" />
                          {attachment.name}
                        </Badge>
                        <span className="truncate text-xs text-muted-foreground">
                          {(attachment.size / 1024).toFixed(0)} KB
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeExistingAttachment(attachment.key)}
                        disabled={isSubmitting}
                      >
                        <X className="h-4 w-4" />
                        <span className="sr-only">Remove attachment</span>
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {pendingUploads.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">New uploads</p>
                <div className="space-y-2">
                  {pendingUploads.map((upload) => (
                    <div
                      key={upload.id}
                      className="flex items-center justify-between rounded-md border border-dashed border-border/40 bg-muted/10 px-3 py-2 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Badge variant="outline" className="flex items-center gap-1">
                          <ImageIcon className="h-3 w-3" />
                          {upload.file.name}
                        </Badge>
                        <span className="truncate text-xs text-muted-foreground">
                          {(upload.file.size / 1024).toFixed(0)} KB
                        </span>
                        {upload.error ? (
                          <span className="text-xs text-destructive">{upload.error}</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">{upload.progress}%</span>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removePendingUpload(upload.id)}
                        disabled={isSubmitting}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === 'create' ? 'Save note' : 'Update note'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface PreviewDialogProps {
  data: { attachment: LearnerNoteAttachment; note: LearnerNote } | null;
  onOpenChange: (open: boolean) => void;
}

function PreviewDialog({ data, onOpenChange }: PreviewDialogProps) {
  const isImage = data?.attachment.contentType.startsWith('image/');

  return (
    <Dialog open={Boolean(data)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        {data ? (
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle>{data.attachment.name}</DialogTitle>
              <DialogDescription>
                Uploaded {formatTimestamp(data.note.createdAt)} • {data.attachment.contentType}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              {isImage ? (
                <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={data.attachment.url}
                    alt={data.attachment.name}
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border/60 bg-muted/10 p-8 text-center text-sm text-muted-foreground">
                  <FileText className="h-8 w-8" />
                  <p>This file type cannot be previewed. Open or download it in a new tab.</p>
                </div>
              )}
              <div className="flex items-center justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => window.open(data.attachment.url, '_blank', 'noopener')}>Open</Button>
                <Button
                  size="sm"
                  onClick={async () => {
                    try {
                      const response = await fetch(data.attachment.url);
                      const blob = await response.blob();
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = data.attachment.name;
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                      URL.revokeObjectURL(url);
                    } catch (error) {
                      console.error('[PreviewDialog] download failed', error);
                      toast.error('Unable to download attachment.');
                    }
                  }}
                >
                  <Download className="mr-2 h-4 w-4" /> Download
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export default LearnerNotesPanel;
