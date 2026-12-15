import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Modal, BlockStack, InlineStack, TextField, Select, Checkbox, ChoiceList, Banner, Text, Button, Spinner,
} from '@shopify/polaris';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createTask, updateTask, uploadTaskPhoto, taskPhotoUrl } from '../../api/tasks.js';
import { todayStr, weekdayMon0, WEEKDAYS, formatDay } from '../../utils/storeDate.js';
import { nextDueDates, occursOn } from '../../utils/taskRecurrence.js';
import { describeRule } from './ruleText.js';

const REPEAT_OPTIONS = [
  { label: 'Does not repeat', value: 'none' },
  { label: 'Daily', value: 'daily' },
  { label: 'Weekly', value: 'weekly' },
  { label: 'Every 2 weeks', value: 'biweekly' },
  { label: 'Monthly', value: 'monthly' },
];
const LEAD_OPTIONS = [
  { label: 'On the due date', value: '0' },
  { label: '1 day before', value: '1' },
  { label: '2 days before', value: '2' },
  { label: '3 days before', value: '3' },
  { label: '7 days before', value: '7' },
];
const END_OPTIONS = [
  { label: 'Never', value: 'never' },
  { label: 'On a date', value: 'date' },
  { label: 'After a number of times', value: 'count' },
];
const MONTH_DAYS = [
  ...Array.from({ length: 28 }, (_, i) => ({ label: `Day ${i + 1}`, value: String(i + 1) })),
  { label: 'Last day of the month', value: '-1' },
];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const MAX_PHOTOS = 5; // keep in step with MAX_PHOTOS in backend services/taskPhoto.js

const blank = () => {
  const today = todayStr();
  return {
    title: '', description: '', assigneeId: '', locationId: '', dueDate: today, needsReview: false,
    ptAssignable: false, ptName: '',
    repeat: 'none', days: [weekdayMon0(today)], dayOfMonth: '1', leadDays: '0',
    endType: 'never', endDate: '', endCount: '10', scope: 'this',
  };
};

export default function TaskFormModal({ open, onClose, task, assignees, locations, session, onSaved }) {
  const queryClient = useQueryClient();
  const editing = !!task;
  const [form, setForm] = useState(blank);
  const [error, setError] = useState(null);
  const [tried, setTried] = useState(false); // inline errors show after the first Create / Save attempt
  // Reference photos, in display order: { key, src, local } (local = object URL of a file chosen here).
  const [photos, setPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setTried(false);
    setPhotos(task ? (task.imageKeys || []).map((key, i) => ({ key, src: taskPhotoUrl(task, 'thumb', i) })) : []);
    setForm(task ? {
      ...blank(), title: task.title, description: task.description || '', assigneeId: task.assigneeId,
      locationId: task.locationId || '', dueDate: task.dueDate, needsReview: task.needsReview,
      ptAssignable: !!task.ptAssignable, ptName: task.ptName || '',
    } : blank());
  }, [open, task]);

  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => p.local && URL.revokeObjectURL(p.src)), []);

  const chooseFiles = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = ''; // lets the same file be picked again
    if (!files.length) return;
    const room = MAX_PHOTOS - photos.length;
    setError(files.length > room ? `Only ${MAX_PHOTOS} photos per task. Added the first ${room}.` : null);
    setUploading(true);
    try {
      for (const file of files.slice(0, Math.max(room, 0))) {
        if (file.size > 10 * 1024 * 1024) { setError(`${file.name} is too large (max 10 MB).`); continue; }
        const { imageKey } = await uploadTaskPhoto(file);
        setPhotos((ps) => [...ps, { key: imageKey, src: URL.createObjectURL(file), local: true }]);
      }
    } catch (err) {
      setError(err.message || 'Photo upload failed');
    } finally {
      setUploading(false);
    }
  };
  const removePhoto = (key) => setPhotos((ps) => {
    const gone = ps.find((p) => p.key === key);
    if (gone?.local) URL.revokeObjectURL(gone.src);
    return ps.filter((p) => p.key !== key);
  });
  const photoKeys = photos.map((p) => p.key);
  const photosChanged = editing && photoKeys.join() !== (task.imageKeys || []).join();

  const set = useCallback((k) => (v) => setForm((f) => ({ ...f, [k]: v })), []);

  const assigneeLabel = (u) => `${u.displayName || u.username}${u.kind === 'store' ? ' (store)' : ''}`;
  const assigneeOptions = useMemo(() => [
    { label: 'Choose who…', value: '', disabled: true },
    ...assignees.map((u) => ({ label: assigneeLabel(u), value: u.id })),
  ], [assignees]);

  // Locations offered = where the chosen assignee works, limited to the manager's own locations.
  const chosen = assignees.find((u) => u.id === form.assigneeId);
  const locationOptions = useMemo(() => {
    if (!chosen) return [];
    const mine = ['admin', 'backoffice'].includes(session.role) ? chosen.locationIds : chosen.locationIds.filter((l) => (session.locationIds || []).includes(l));
    return mine.map((id) => ({ label: locations.find((l) => l.id === id)?.name || id, value: id }));
  }, [chosen, locations, session]);

  // Pick the location automatically when there's only one choice.
  useEffect(() => {
    if (!open || editing && form.locationId) return;
    if (locationOptions.length === 1 && form.locationId !== locationOptions[0].value) setForm((f) => ({ ...f, locationId: locationOptions[0].value }));
    if (locationOptions.length > 1 && !locationOptions.some((o) => o.value === form.locationId)) setForm((f) => ({ ...f, locationId: '' }));
  }, [open, editing, locationOptions, form.locationId]);

  const setRepeat = (value) => setForm((f) => ({
    ...f, repeat: value,
    days: value === 'daily' ? ALL_DAYS : (f.repeat === 'daily' || f.repeat === 'none' ? [weekdayMon0(f.dueDate || todayStr())] : f.days),
  }));
  // The first due date must itself be an occurrence, or no task is made for it. When it moves, carry a
  // single chosen weekday (or the matching day of month) along with it.
  const setDueDate = (v) => setForm((f) => {
    const next = { ...f, dueDate: v };
    if (editing || f.repeat === 'none' || !v || !f.dueDate) return next;
    if (['weekly', 'biweekly'].includes(f.repeat) && f.days.length === 1 && f.days[0] === weekdayMon0(f.dueDate)) next.days = [weekdayMon0(v)];
    if (f.repeat === 'monthly' && f.dayOfMonth === String(Number(f.dueDate.slice(8))) && Number(v.slice(8)) <= 28) next.dayOfMonth = String(Number(v.slice(8)));
    return next;
  });
  const toggleDay = (d, on) => setForm((f) => ({ ...f, days: on ? [...new Set([...f.days, d])].sort() : f.days.filter((x) => x !== d) }));

  // The task date is the day it appears: today for a new task, fixed once it exists.
  const taskDate = editing ? task.taskDate : todayStr();
  const today = todayStr();
  // Admin may correct any task, finished ones and past due dates included (the server allows it too).
  const adminEdit = editing && session.role === 'admin';
  const finished = editing && !!(task.completedAt || task.dismissedAt);
  const dueError = !form.dueDate ? 'Choose a due date'
    : (editing ? !adminEdit && form.dueDate !== task.dueDate && form.dueDate < today : form.dueDate < taskDate) ? 'Due date can’t be before the task date.' : null;
  const titleError = tried && !form.title.trim() ? 'Add a task title.' : null;
  const assigneeError = tried && !form.assigneeId ? 'Choose who this is for.' : null;
  const locationError = tried && locationOptions.length > 1 && !form.locationId ? 'Choose a location.' : null;

  const rulePreview = useMemo(() => {
    if (editing || form.repeat === 'none' || !form.dueDate) return null;
    const rule = {
      frequency: form.repeat, startDate: form.dueDate, leadDays: Number(form.leadDays), endType: form.endType,
      daysOfWeek: form.repeat === 'monthly' ? [] : form.days, dayOfMonth: form.repeat === 'monthly' ? Number(form.dayOfMonth) : null,
      endDate: form.endType === 'date' ? form.endDate : null, endCount: form.endType === 'count' ? Number(form.endCount) : null,
    };
    if (rule.frequency !== 'monthly' && !rule.daysOfWeek.length) return { summary: null, dates: [], firstMatches: true };
    return { summary: describeRule(rule), dates: nextDueDates(rule, 5), firstMatches: occursOn({ ...rule, endType: 'never' }, rule.startDate) };
  }, [editing, form]);

  const firstDueError = rulePreview && !rulePreview.firstMatches
    ? `${formatDay(form.dueDate, today)} isn't one of the repeat days. Change the first due date or the days.` : null;

  const submit = () => {
    setTried(true);
    if (!form.title.trim() || !form.assigneeId || dueError || firstDueError || (locationOptions.length > 1 && !form.locationId)) return;
    save.mutate();
  };

  const save = useMutation({
    mutationFn: () => {
      if (editing) {
        const body = {
          title: form.title, description: form.description, needsReview: form.needsReview,
          ptAssignable: form.ptAssignable, ptName: form.ptAssignable ? form.ptName : '',
        };
        if (form.dueDate !== task.dueDate) body.dueDate = form.dueDate; // unchanged past dates would be rejected
        if (form.assigneeId !== task.assigneeId || form.locationId !== (task.locationId || '')) {
          body.assigneeId = form.assigneeId;
          if (form.locationId) body.locationId = form.locationId;
        }
        if (photosChanged) body.imageKeys = photoKeys;
        if (task.ruleId) body.scope = form.scope;
        return updateTask(task.id, body);
      }
      const body = {
        title: form.title, description: form.description, assigneeId: form.assigneeId, dueDate: form.dueDate, needsReview: form.needsReview,
        ptAssignable: form.ptAssignable, ...(form.ptAssignable && form.ptName.trim() && { ptName: form.ptName }),
      };
      if (form.locationId) body.locationId = form.locationId;
      if (photoKeys.length) body.imageKeys = photoKeys; // a repeat copies them onto every task it makes
      if (form.repeat !== 'none') {
        body.repeat = {
          frequency: form.repeat, leadDays: Number(form.leadDays), endType: form.endType,
          ...(form.repeat === 'monthly' ? { dayOfMonth: Number(form.dayOfMonth) } : { daysOfWeek: form.days }),
          ...(form.endType === 'date' && { endDate: form.endDate }),
          ...(form.endType === 'count' && { endCount: Number(form.endCount) }),
        };
      }
      return createTask(body);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-summary'] });
      queryClient.invalidateQueries({ queryKey: ['task-rules'] });
      let msg = editing ? 'Task updated' : res?.rule ? 'Repeating task created' : 'Task created';
      if (!editing && res?.rule && !res.created && rulePreview?.dates[0]) {
        const lead = Number(form.leadDays) || 0;
        const first = rulePreview.dates[0];
        const appears = new Date(Date.parse(`${first}T00:00:00Z`) - lead * 86400000).toISOString().slice(0, 10);
        msg = `Repeat created. First task due ${formatDay(first, today)}${lead ? `, appears ${formatDay(appears, today)}` : ''}. See To do.`;
      }
      onSaved(msg);
      onClose();
    },
    onError: (e) => setError(e.message || 'Save failed'),
  });

  const showDays = !editing && ['daily', 'weekly', 'biweekly'].includes(form.repeat);

  return (
    <Modal
      open={open} onClose={onClose} title={editing ? 'Edit task' : 'New task'}
      primaryAction={{ content: editing ? 'Save changes' : 'Create task', onAction: submit, loading: save.isPending, disabled: !!dueError || !!firstDueError || uploading }}
      secondaryActions={[{ content: 'Cancel', onAction: onClose }]}
    >
      <Modal.Section>
        <BlockStack gap="300">
          {error && <Banner tone="critical">{error}</Banner>}
          {finished && <Banner tone="info">This task is finished. Your changes keep its done and review status as they are.</Banner>}
          <TextField label="Task date" value={formatDay(taskDate, today)} readOnly disabled autoComplete="off" helpText="The day this task appears on the list." />
          <TextField label="Title" requiredIndicator value={form.title} onChange={set('title')} maxLength={80} showCharacterCount error={titleError} autoComplete="off" />
          <TextField label="Description (optional)" value={form.description} onChange={set('description')} multiline={3} maxLength={500} showCharacterCount autoComplete="off" />
          <BlockStack gap="150">
            <Text variant="bodyMd" as="span">Photos <Text as="span" tone="subdued">(recommended, up to {MAX_PHOTOS})</Text></Text>
            {photos.length > 0 && (
              <InlineStack gap="300">
                {photos.map((p, i) => (
                  <BlockStack key={p.key} gap="100" inlineAlign="center">
                    <img src={p.src} alt={`Attached photo ${i + 1}`} width={96} height={96} style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--p-color-border)' }} />
                    <Button tone="critical" variant="plain" onClick={() => removePhoto(p.key)} accessibilityLabel={`Remove photo ${i + 1}`}>Remove</Button>
                  </BlockStack>
                ))}
              </InlineStack>
            )}
            <InlineStack gap="300" blockAlign="center">
              {uploading
                ? <><Spinner size="small" accessibilityLabel="Uploading photo" /><Text tone="subdued">Uploading…</Text></>
                : photos.length < MAX_PHOTOS && <Button onClick={() => fileRef.current?.click()}>{photos.length ? 'Add another photo' : 'Choose photos'}</Button>}
              {!photos.length && !uploading && <Text variant="bodySm" tone="subdued">Take a photo or upload · JPG, PNG or WebP · up to 10 MB each</Text>}
            </InlineStack>
            <input ref={fileRef} type="file" accept="image/*" multiple onChange={chooseFiles} hidden />
            {!editing && form.repeat !== 'none' && <Text variant="bodySm" tone="subdued">For repeats, the photos are copied onto every task in the series.</Text>}
          </BlockStack>
          <Select label="Assigned to" requiredIndicator options={assigneeOptions} value={form.assigneeId} onChange={set('assigneeId')} error={assigneeError} />
          {locationOptions.length > 1 && (
            <Select label="Location" options={[{ label: 'Choose a location…', value: '', disabled: true }, ...locationOptions]} value={form.locationId} onChange={set('locationId')} error={locationError} />
          )}
          <TextField label={!editing && form.repeat !== 'none' ? 'First due date' : 'Due date'} type="date" requiredIndicator value={form.dueDate} onChange={setDueDate} error={dueError || firstDueError} autoComplete="off" />
          <Checkbox label="Needs review" helpText="After it's ticked, a manager or back office checks and approves it." checked={form.needsReview} onChange={set('needsReview')} />
          <Checkbox label="A part-timer (PT) can do this" helpText="PTs have no login. Note which PT it's given to; it can also be filled in when the task is ticked." checked={form.ptAssignable} onChange={set('ptAssignable')} />
          {form.ptAssignable && (
            <TextField label="PT name (optional)" value={form.ptName} onChange={set('ptName')} maxLength={60} autoComplete="off"
              helpText={!editing && form.repeat !== 'none' ? 'Copied onto every task in the series; change it per task later.' : undefined} />
          )}

          {editing && task.ruleId && (
            <ChoiceList
              title="This task is part of a repeat"
              choices={[
                { label: 'This task only', value: 'this' },
                { label: 'This and future tasks', value: 'future', helpText: 'Changes the repeat. Tasks already created stay as they are.' },
              ]}
              selected={[form.scope]} onChange={(v) => set('scope')(v[0])}
            />
          )}

          {!editing && (
            <>
              <Select label="Repeat" options={REPEAT_OPTIONS} value={form.repeat} onChange={setRepeat} />
              {showDays && (
                <BlockStack gap="100">
                  <Text variant="bodyMd" fontWeight="medium">On these days</Text>
                  <InlineStack gap="300" wrap>
                    {WEEKDAYS.map((name, d) => <Checkbox key={name} label={name} checked={form.days.includes(d)} onChange={(on) => toggleDay(d, on)} />)}
                  </InlineStack>
                </BlockStack>
              )}
              {form.repeat === 'monthly' && <Select label="On" options={MONTH_DAYS} value={form.dayOfMonth} onChange={set('dayOfMonth')} />}
              {form.repeat !== 'none' && (
                <>
                  <Select label="Appears" options={LEAD_OPTIONS} value={form.leadDays} onChange={set('leadDays')} helpText="How early the task shows up on the list." />
                  <Select label="Ends" options={END_OPTIONS} value={form.endType} onChange={set('endType')} />
                  {form.endType === 'date' && <TextField label="Last due date" type="date" value={form.endDate} onChange={set('endDate')} autoComplete="off" />}
                  {form.endType === 'count' && <TextField label="Number of times" type="number" min={1} max={1000} value={form.endCount} onChange={set('endCount')} autoComplete="off" />}
                  {rulePreview && (
                    <BlockStack gap="100">
                      <Text variant="bodyMd" fontWeight="medium">Next due</Text>
                      {rulePreview.summary && <Text variant="bodySm" tone="subdued">{rulePreview.summary}</Text>}
                      {rulePreview.dates.length
                        ? <Text variant="bodyMd">{rulePreview.dates.map((d) => formatDay(d, today)).join(' · ')}</Text>
                        : <Text variant="bodyMd" tone="critical">No dates match — pick at least one day.</Text>}
                    </BlockStack>
                  )}
                </>
              )}
            </>
          )}
        </BlockStack>
      </Modal.Section>
    </Modal>
  );
}
