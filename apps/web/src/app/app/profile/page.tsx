'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  apiClient,
  User,
  LearnerSocialLink,
  LearnerEducationDetail,
  LearnerGender,
} from '@/lib/api-client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Loader2, Plus, Save, Trash2, Upload, ArrowLeft } from 'lucide-react';

const SOCIAL_OPTIONS = [
  'LinkedIn',
  'Twitter',
  'GitHub',
  'Facebook',
  'Instagram',
  'Website',
  'YouTube',
  'Behance',
  'Dribbble',
  'Other',
];

const GENDER_LABELS: Record<LearnerGender, string> = {
  male: 'Male',
  female: 'Female',
  transgender: 'Transgender',
  rather_not_to_say: 'Rather Not to Say',
};

type ProfileFormState = {
  name: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  state: string;
  dateOfBirth: string;
  gender: LearnerGender | '';
  avatarUrl: string | null;
};

type EducationFormState = Required<LearnerEducationDetail> & {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  graduationYear: string;
};

export default function LearnerProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<User | null>(null);
  const [formState, setFormState] = useState<ProfileFormState | null>(null);
  const [education, setEducation] = useState<EducationFormState | null>(null);
  const [socialLinks, setSocialLinks] = useState<LearnerSocialLink[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [pendingSocial, setPendingSocial] = useState<{ platform: string; url: string; customPlatform: string }>({
    platform: '',
    url: '',
    customPlatform: '',
  });

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    setIsLoading(true);
    try {
      const user = await apiClient.getMyProfile();
      setProfile(user);
      setFormState({
        name: user.name ?? '',
        phone: user.phone ?? '',
        address: user.address ?? '',
        city: user.city ?? '',
        postalCode: user.postalCode ?? '',
        country: user.country ?? '',
        state: user.state ?? '',
        dateOfBirth: user.dateOfBirth ?? '',
        gender: (user.gender as LearnerGender) ?? '',
        avatarUrl: user.avatarUrl ?? null,
      });
      setEducation({
        institution: user.educationDetail?.institution ?? '',
        degree: user.educationDetail?.degree ?? '',
        fieldOfStudy: user.educationDetail?.fieldOfStudy ?? '',
        graduationYear: user.educationDetail?.graduationYear ?? '',
      });
      setSocialLinks(user.socialLinks ?? []);
    } catch (error) {
      console.error('Failed to load learner profile', error);
      toast.error('Unable to load your profile. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };

  const refreshProfile = async () => {
    await loadProfile();
  };

  const initials = useMemo(() => {
    if (!formState?.name) return 'U';
    return formState.name
      .split(' ')
      .map((chunk) => chunk[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }, [formState?.name]);

  const availableSocialOptions = useMemo(() => {
    const taken = new Set(socialLinks.map((link) => link.social.toLowerCase()));
    return SOCIAL_OPTIONS.filter((option) => option === 'Other' || !taken.has(option.toLowerCase()));
  }, [socialLinks]);

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !formState) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Profile photo must be less than 5MB.');
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const uploadData = await apiClient.getGenericUploadUrl(file.name, file.type, 'avatars/learners');
      const formData = new FormData();
      Object.entries(uploadData.fields).forEach(([key, value]) => {
        formData.append(key, value);
      });
      formData.append('file', file);

      const uploadResponse = await fetch(uploadData.url, {
        method: 'POST',
        body: formData,
      });

      if (!uploadResponse.ok) {
        throw new Error(`Upload failed with status ${uploadResponse.status}`);
      }

      const newAvatarUrl = uploadData.publicUrl;
      setFormState({ ...formState, avatarUrl: newAvatarUrl });
      toast.success('Profile photo updated');
    } catch (error) {
      console.error('Failed to upload avatar', error);
      toast.error('Unable to upload profile photo. Please try again.');
    } finally {
      setIsUploadingAvatar(false);
      event.target.value = '';
    }
  };

  const handleSocialAdd = () => {
    const platform = pendingSocial.platform === 'Other'
      ? pendingSocial.customPlatform.trim()
      : pendingSocial.platform.trim();
    const url = pendingSocial.url.trim();

    if (!platform) {
      toast.error('Select or enter a social platform.');
      return;
    }

    if (!url) {
      toast.error('Enter the URL for the social profile.');
      return;
    }

    if (socialLinks.some((link) => link.social.toLowerCase() === platform.toLowerCase())) {
      toast.error('This social platform has already been added.');
      return;
    }

    try {
      new URL(url);
    } catch (error) {
      toast.error('Please provide a valid URL.');
      return;
    }

    setSocialLinks([...socialLinks, { social: platform, value: url }]);
    setPendingSocial({ platform: '', url: '', customPlatform: '' });
  };

  const handleSocialRemove = (platform: string) => {
    setSocialLinks((links) => links.filter((link) => link.social !== platform));
  };

  const handleSave = async () => {
    if (!formState) return;

    if (!formState.name || formState.name.trim().length < 2) {
      toast.error('Name must be at least 2 characters long.');
      return;
    }

    if (formState.phone && !/^[0-9+]{8,15}$/.test(formState.phone.trim())) {
      toast.error('Phone number must contain 8–15 digits and optional leading plus sign.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: formState.name.trim() || undefined,
        phone: formState.phone.trim() || null,
        address: formState.address.trim() || null,
        city: formState.city.trim() || null,
        postalCode: formState.postalCode.trim() || null,
        country: formState.country.trim() || null,
        state: formState.state.trim() || null,
        dateOfBirth: formState.dateOfBirth ? formState.dateOfBirth : null,
        gender: formState.gender || null,
        avatarUrl: formState.avatarUrl ?? null,
        educationDetail: education
          ? {
              institution: education.institution.trim() || undefined,
              degree: education.degree.trim() || undefined,
              fieldOfStudy: education.fieldOfStudy.trim() || undefined,
              graduationYear: education.graduationYear.trim() || undefined,
            }
          : undefined,
        socialLinks: socialLinks.length ? socialLinks : null,
      };

      const updated = await apiClient.updateMyProfile(payload);
      setProfile(updated);
      setFormState({
        name: updated.name ?? '',
        phone: updated.phone ?? '',
        address: updated.address ?? '',
        city: updated.city ?? '',
        postalCode: updated.postalCode ?? '',
        country: updated.country ?? '',
        state: updated.state ?? '',
        dateOfBirth: updated.dateOfBirth ?? '',
        gender: (updated.gender as LearnerGender) ?? '',
        avatarUrl: updated.avatarUrl ?? null,
      });
      setEducation({
        institution: updated.educationDetail?.institution ?? '',
        degree: updated.educationDetail?.degree ?? '',
        fieldOfStudy: updated.educationDetail?.fieldOfStudy ?? '',
        graduationYear: updated.educationDetail?.graduationYear ?? '',
      });
      setSocialLinks(updated.socialLinks ?? []);
      toast.success('Profile updated successfully');
    } catch (error: any) {
      console.error('Failed to update profile', error);
      const message = error?.message || 'Unable to save profile changes. Please try again.';
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || !formState || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <p>Loading your profile…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" className="px-2" onClick={() => router.push('/app/dashboard')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>
          <div>
            <h1 className="text-3xl font-semibold text-foreground">Profile Settings</h1>
            <p className="text-sm text-muted-foreground">Manage how other learners and instructors see you.</p>
          </div>
        </div>
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              Save Changes
            </>
          )}
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-6 py-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar className="h-20 w-20">
                {formState.avatarUrl ? (
                  <AvatarImage src={formState.avatarUrl} alt={formState.name} />
                ) : (
                  <AvatarFallback className="bg-primary/10 text-primary text-lg font-semibold">
                    {initials}
                  </AvatarFallback>
                )}
              </Avatar>
              <label
                htmlFor="avatar-upload"
                className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow hover:bg-primary/90"
              >
                {isUploadingAvatar ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarUpload}
                  disabled={isUploadingAvatar}
                />
              </label>
            </div>
            <div>
              <h2 className="text-xl font-semibold text-foreground">{formState.name}</h2>
              <p className="text-sm text-muted-foreground">Joined {new Date(profile.createdAt).toLocaleDateString()}</p>
            </div>
          </div>
          <div className="space-y-2 text-sm text-muted-foreground">
            <div>
              <span className="font-medium text-foreground">Email:</span> {profile.email}
            </div>
            <div>
              <span className="font-medium text-foreground">Role:</span> Learner
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>Basic details we use around the platform.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                value={formState.name}
                onChange={(event) => setFormState({ ...formState, name: event.target.value })}
                placeholder="Enter your full name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                value={formState.phone}
                onChange={(event) => setFormState({ ...formState, phone: event.target.value })}
                placeholder="e.g. +15551234567"
              />
              <p className="text-xs text-muted-foreground">
                Use digits and plus sign only (8–15 characters).
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dateOfBirth">Date of Birth</Label>
              <Input
                id="dateOfBirth"
                type="date"
                value={formState.dateOfBirth}
                onChange={(event) => setFormState({ ...formState, dateOfBirth: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Gender</Label>
              <Select
                value={formState.gender || 'not_specified'}
                onValueChange={(value) =>
                  setFormState({
                    ...formState,
                    gender: value === 'not_specified' ? '' : (value as LearnerGender),
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="not_specified">Prefer not to say</SelectItem>
                  {Object.entries(GENDER_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Address</CardTitle>
            <CardDescription>We use this information for certificates and reports.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="address">Street Address</Label>
              <Textarea
                id="address"
                value={formState.address}
                onChange={(event) => setFormState({ ...formState, address: event.target.value })}
                placeholder="Your current address"
                rows={3}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  value={formState.city}
                  onChange={(event) => setFormState({ ...formState, city: event.target.value })}
                  placeholder="City"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="state">State / Province</Label>
                <Input
                  id="state"
                  value={formState.state}
                  onChange={(event) => setFormState({ ...formState, state: event.target.value })}
                  placeholder="State or province"
                />
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="postalCode">Postal Code</Label>
                <Input
                  id="postalCode"
                  value={formState.postalCode}
                  onChange={(event) => setFormState({ ...formState, postalCode: event.target.value })}
                  placeholder="Postal code"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="country">Country</Label>
                <Input
                  id="country"
                  value={formState.country}
                  onChange={(event) => setFormState({ ...formState, country: event.target.value })}
                  placeholder="Country"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Education</CardTitle>
            <CardDescription>Tell us about your most recent education experience.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="institution">Institution</Label>
              <Input
                id="institution"
                value={education?.institution ?? ''}
                onChange={(event) => setEducation({ ...(education ?? { institution: '', degree: '', fieldOfStudy: '', graduationYear: '' }), institution: event.target.value })}
                placeholder="School or college name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="degree">Degree</Label>
              <Input
                id="degree"
                value={education?.degree ?? ''}
                onChange={(event) => setEducation({ ...(education ?? { institution: '', degree: '', fieldOfStudy: '', graduationYear: '' }), degree: event.target.value })}
                placeholder="Degree or certification"
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="fieldOfStudy">Field of Study</Label>
                <Input
                  id="fieldOfStudy"
                  value={education?.fieldOfStudy ?? ''}
                  onChange={(event) => setEducation({ ...(education ?? { institution: '', degree: '', fieldOfStudy: '', graduationYear: '' }), fieldOfStudy: event.target.value })}
                  placeholder="Discipline"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="graduationYear">Graduation Year</Label>
                <Input
                  id="graduationYear"
                  value={education?.graduationYear ?? ''}
                  onChange={(event) => setEducation({ ...(education ?? { institution: '', degree: '', fieldOfStudy: '', graduationYear: '' }), graduationYear: event.target.value })}
                  placeholder="YYYY"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Social Links</CardTitle>
            <CardDescription>Share where classmates can connect with you.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Platform</Label>
                <Select
                  value={pendingSocial.platform}
                  onValueChange={(value) => setPendingSocial({ ...pendingSocial, platform: value, customPlatform: value === 'Other' ? pendingSocial.customPlatform : '' })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select platform" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableSocialOptions.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {pendingSocial.platform === 'Other' && (
                  <Input
                    className="mt-2"
                    placeholder="Custom platform name"
                    value={pendingSocial.customPlatform}
                    onChange={(event) => setPendingSocial({ ...pendingSocial, customPlatform: event.target.value })}
                  />
                )}
              </div>
              <div className="space-y-2">
                <Label>URL</Label>
                <Input
                  placeholder="https://…"
                  value={pendingSocial.url}
                  onChange={(event) => setPendingSocial({ ...pendingSocial, url: event.target.value })}
                />
              </div>
            </div>
            <Button type="button" variant="outline" onClick={handleSocialAdd} disabled={!availableSocialOptions.length}>
              <Plus className="mr-2 h-4 w-4" />
              Add Social Link
            </Button>

            {socialLinks.length > 0 ? (
              <div className="space-y-2">
                {socialLinks.map((link) => (
                  <div
                    key={link.social}
                    className="flex items-center justify-between rounded-lg border border-border/50 bg-muted/20 px-3 py-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                        <Badge variant="secondary">{link.social}</Badge>
                        <a href={link.value} target="_blank" rel="noreferrer" className="text-primary underline">
                          {link.value}
                        </a>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => handleSocialRemove(link.social)}>
                      <Trash2 className="h-4 w-4" />
                      <span className="sr-only">Remove</span>
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No social links added yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Key account details that cannot be changed here.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1 text-sm">
            <p className="text-muted-foreground">Email</p>
            <p className="font-medium text-foreground">{profile.email}</p>
          </div>
          <div className="space-y-1 text-sm">
            <p className="text-muted-foreground">Joined</p>
            <p className="font-medium text-foreground">{new Date(profile.createdAt).toLocaleDateString()}</p>
          </div>
          <div className="space-y-1 text-sm">
            <p className="text-muted-foreground">Last updated</p>
            <p className="font-medium text-foreground">{new Date(profile.updatedAt).toLocaleDateString()}</p>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button variant="outline" onClick={refreshProfile} disabled={isSaving || isLoading}>
          Refresh data
        </Button>
      </div>
    </div>
  );
}
