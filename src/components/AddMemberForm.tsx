// The ONE "Add New Team Member" card (Don 2026-10-27 11:01 PM: "Keep the same
// style as until now. Just add another option of manager."). The admin Team
// screen, a coordinator's Team screen and a venue owner's Team sheet all use
// it; the role list, assignment and rights controls, and venue note
// differ. Owners and coordinators may add a Mashgiach or a Manager (server:
// staffAddsMember); the server decides and its answer is shown as written.
import React, { useEffect, useRef, useState } from 'react';
import { UserPlus, User, Mail, AlertTriangle, Phone } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { DEFAULT_ROLE_PERMISSIONS } from '../lib/permissions';
import { normalizePhone } from '../lib/kioskCodeShare';
import { InviteLinkCard } from './InviteLinkCard';
import type { UserPermissions, UserRole, Venue } from '../types';

/** Item 10i: what Add member returns when the agency's Phase C is ON (the server made an invite, not a user). */
export interface AddMemberInvite {
  link: string;
  name: string;
  email: string;
}

export type AddMemberRole = 'mashgiach' | 'coordinator' | 'manager';
/** The role picker's labels, the same everywhere. */
export const ADD_MEMBER_ROLE_LABEL: Record<AddMemberRole, string> = {
  mashgiach: 'Mashgiach (Field Inspector)',
  coordinator: 'Coordinator (Can Add Tasks)',
  manager: 'Manager (Runs this venue)',
};
/** What an owner or coordinator is told under the form: where the person joins, and that the admins hear about it. */
export const STAFF_ADD_NOTE = (venue?: string) => `They join ${venue || 'this venue'}. Your agency admins are notified, and it shows in Announcements.`;
/** The admin's roles; an owner or coordinator gets STAFF_ADD_ROLES (lib/permissions). */
export const ADMIN_ADD_ROLES: readonly AddMemberRole[] = ['mashgiach', 'coordinator', 'manager'];

export interface AddMemberInput {
  name: string;
  email: string;
  role: UserRole;
  venueId?: string;
  venueIds?: string[];
  factoryIds?: string[];
  pool?: true;
  confirmSharedPhone?: true;
  permissions?: UserPermissions;
  phoneNumber?: string;
}

interface AddMemberFormProps {
  /** The roles offered, first = default. Anything else is never sent (fail closed). */
  roles: readonly AddMemberRole[];
  /** Admin only: the rights checkboxes. Owners/coordinators get role-default rights (the server sets them). */
  showPermissions: boolean;
  venueId?: string;
  venues?: readonly Venue[];
  venueNote?: string;
  existingEmails: readonly string[];
  onAddUser: (input: AddMemberInput) => Promise<void | AddMemberInvite>;
  onCancel?: () => void;
  onInviteDone?: () => void;
  doneLabel?: string;
  /** Keeps element ids unique when two forms could exist. */
  idPrefix?: string;
}

export function AddMemberForm({ roles, showPermissions, venueId, venues = [], venueNote, existingEmails, onAddUser, onCancel, onInviteDone, doneLabel = 'Add another person', idPrefix = '' }: AddMemberFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [role, setRole] = useState<AddMemberRole>(roles[0] || 'mashgiach');
  // null is the Pool. An empty list means the admin still needs to choose.
  const [assignment, setAssignment] = useState<string[] | null>(role === 'mashgiach' ? null : []);
  const [factories, setFactories] = useState<{ id: string; name: string }[]>([]);
  const [factoryIds, setFactoryIds] = useState<string[]>([]);
  useEffect(() => {
    if (!showPermissions) return;
    let cancelled = false;
    // Only admins receive connected factory candidates in this response.
    apiFetch('/api/food-service').then(async (response) => {
      if (!response.ok) return;
      const { candidates } = await response.json();
      if (!cancelled && Array.isArray(candidates)) {
        setFactories(candidates.sort((a, b) => a.name.localeCompare(b.name)));
      }
    }).catch(() => { /* Keep the form usable if the factory list is unavailable. */ });
    return () => { cancelled = true; };
  }, [showPermissions]);
  const [assignmentError, setAssignmentError] = useState('');
  const picked = assignment?.filter((id) => venues.some((v) => v.id === id)) ?? [];
  const choose = (ids: string[] | null) => {
    setAssignment(ids);
    setAssignmentError('');
  };
  const [canFill, setCanFill] = useState<boolean>(true);
  const [canAssign, setCanAssign] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sharedPhone, setSharedPhone] = useState<{ input: AddMemberInput; message: string } | null>(null);
  const [inviteResult, setInviteResult] = useState<{ link: string; forWhom: string } | null>(null);
  // The short confirmation replaces a long form inside the scrolling Team sheet.
  const phonePrompt = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sharedPhone) phonePrompt.current?.focus();
  }, [sharedPhone]);
  // An answer that lands after the form is gone (sheet closed) is dropped.
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const pickRole = (r: string): AddMemberRole => ((roles as readonly string[]).includes(r) ? (r as AddMemberRole) : (roles[0] || 'mashgiach'));

  const handleRoleChange = (next: string) => {
    const r = pickRole(next);
    setRole(r);
    if (r === 'manager') setFactoryIds([]);
    if (showPermissions) {
      if (r === 'manager') choose(picked.slice(0, 1));
      else choose(r === 'mashgiach' && !picked.length ? null : picked);
    }
    // QA2 #23: a new role starts from that role's own permissions (a coordinator can add tasks).
    const defaults = DEFAULT_ROLE_PERMISSIONS[r] || { canFillTasks: true, canAssignTasks: false };
    setCanFill(defaults.canFillTasks ?? false);
    setCanAssign(defaults.canAssignTasks ?? false);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    // Invites are always on (Don 2026-10-22): a new person gets a link and chooses their own password.
    if (!name.trim() || !email.trim()) {
      setError('Please provide a name and an email.');
      return;
    }
    const phoneClean = normalizePhone(newPhone);
    if (phoneClean === null) {
      setError("That phone number doesn't look right. Use digits, with + and the country code outside the US.");
      return;
    }
    const emailClean = email.trim().toLowerCase();
    if (existingEmails.some((x) => (x || '').toLowerCase() === emailClean)) {
      setError('A team member with this email already exists.');
      return;
    }
    const pool = assignment === null && role === 'mashgiach';
    if (showPermissions && assignment && picked.length !== assignment.length) {
      setAssignmentError('An establishment is no longer available. Please review your selection.');
      setAssignment(picked);
      return;
    }
    if (showPermissions && !pool && !picked.length) {
      setAssignmentError(role === 'mashgiach'
        ? 'Choose at least one establishment, or choose the Mashgiach Pool.'
        : role === 'manager' ? 'Choose one establishment.' : 'Choose at least one establishment.');
      return;
    }
    await sendInvite({
      name: name.trim(),
      email: emailClean,
      role: pickRole(role),
      ...(showPermissions && role !== 'manager' && factoryIds.length ? { factoryIds } : {}),
      ...(showPermissions ? (pool ? { pool: true as const } : { venueIds: picked }) : { venueId }),
      ...(showPermissions ? { permissions: { canFillTasks: canFill, canAssignTasks: canAssign } } : {}),
      ...(phoneClean ? { phoneNumber: phoneClean } : {}),
    });
  };

  const sendInvite = async (input: AddMemberInput) => {
    if (isSubmitting) return;
    try {
      setIsSubmitting(true);
      const added = await onAddUser(input);
      if (!alive.current) return;
      setSharedPhone(null);
      if (added && typeof added.link === 'string') {
        const destination = input.pool ? 'Mashgiach Pool' : (input.venueIds ?? []).map((id) => venues.find((v) => v.id === id)?.name).join(', ');
        setInviteResult({ link: added.link, forWhom: `${added.name} (${added.email})${showPermissions ? ' — ' + destination : ''}` });
      }
      setName('');
      setEmail('');
      setNewPhone('');
      setFactoryIds([]);
      handleRoleChange(roles[0] || 'mashgiach');
      if (showPermissions) choose(roles[0] === 'mashgiach' ? null : []);
    } catch (err: any) {
      if (!alive.current) return;
      if (input.pool && input.phoneNumber && !input.confirmSharedPhone && err?.code === 'POOL_PHONE_SHARED') {
        setSharedPhone({ input, message: err.message });
      } else {
        setSharedPhone(null);
        setError(err?.message || 'Failed to add team member.');
      }
    } finally {
      if (alive.current) setIsSubmitting(false);
    }
  };

  return (
    <div data-add-member-card className="p-4 rounded-2xl bg-sunken border border-line e1">
      <h3 className="text-xs font-bold uppercase tracking-wider text-ink-soft mb-3 flex items-center gap-1.5">
        <UserPlus className="w-3.5 h-3.5 text-ok" />
        Add New Team Member
      </h3>

      {error && (
        <div className="mb-3 p-2.5 rounded-xl bg-bad-bg border border-bad text-xs text-bad flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {inviteResult ? (
        <InviteLinkCard
          link={inviteResult.link}
          forWhom={inviteResult.forWhom}
          onDone={() => { setInviteResult(null); onInviteDone?.(); }}
          doneLabel={doneLabel}
        />
      ) : sharedPhone ? (
        <div ref={phonePrompt} tabIndex={-1} role="group" aria-label="Confirm shared phone number" className="space-y-3 focus:outline-none">
          <div role="alert" className="rounded-xl bg-warn-bg p-3 text-base text-ink break-words">
            <p className="flex items-start gap-2 text-warn">
              <AlertTriangle className="size-5 shrink-0 mt-1" aria-hidden="true" />
              {sharedPhone.message}
            </p>
            <p className="mt-2">Does {sharedPhone.input.name} also use {sharedPhone.input.phoneNumber}?</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" disabled={isSubmitting}
              onClick={() => sendInvite({ ...sharedPhone.input, confirmSharedPhone: true })}
              className="pressable min-h-11 rounded-xl bg-gold-deep text-paper px-4 text-sm font-bold cursor-pointer disabled:opacity-50">
              {isSubmitting ? 'Creating link…' : 'Yes, create invite link'}
            </button>
            <button type="button" disabled={isSubmitting} onClick={() => setSharedPhone(null)}
              className="pressable min-h-11 rounded-xl border border-line-control bg-surface text-ink px-4 text-sm font-semibold cursor-pointer disabled:opacity-50">
              Back to form
            </button>
          </div>
        </div>
      ) : (
      <form data-add-member-form onSubmit={handleAddSubmit} className={`space-y-3 text-xs ${showPermissions ? '[&_select]:min-h-11 [&_button]:min-h-11 [&_input:where([type=text],[type=tel],[type=email])]:min-h-11' : ''}`}>
        <p data-invite-mode-note className="text-sm text-ink-soft">
          No password needed. You'll get a link to send them, and they choose their own password.
        </p>
        {venueNote && <p data-add-member-venue-note className="text-sm text-ink-soft">{venueNote}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-4">
            <label className="block font-semibold text-ink-soft mb-1">
              Full Name
            </label>
            <div className="relative">
              <User className="w-3.5 h-3.5 text-ink-soft absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id={`${idPrefix}new-member-name-input`}
                type="text"
                required
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-8 pr-3 py-2 placeholder-ink-faint focus:outline-none min-w-0 bg-surface border border-line-control rounded-lg text-base text-ink focus:ring-2 focus:ring-gold/40 focus:border-gold"
              />
            </div>
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-ink-soft mb-1">
              Email
            </label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-ink-soft absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id={`${idPrefix}new-member-email-input`}
                type="email"
                required
                placeholder="e.g. dcohen@hartfordkashrut.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-8 pr-3 py-2 placeholder-ink-faint focus:outline-none min-w-0 bg-surface border border-line-control rounded-lg text-base text-ink focus:ring-2 focus:ring-gold/40 focus:border-gold"
              />
            </div>
          </div>


          <div className="sm:col-span-4">
            <label className="block font-semibold text-ink-soft mb-1">
              Role
            </label>
            <select
              id={`${idPrefix}new-member-role-select`}
              data-add-member-role
              value={pickRole(role)}
              onChange={(e) => handleRoleChange(e.target.value)}
              className="w-full py-2 px-3 font-medium focus:outline-none min-w-0 bg-surface border border-line-control rounded-lg text-base text-ink focus:ring-2 focus:ring-gold/40 focus:border-gold"
            >
              {roles.map((r) => <option key={r} value={r}>{ADD_MEMBER_ROLE_LABEL[r]}</option>)}
            </select>
          </div>
        </div>

        {/* K1: optional phone, so a kiosk code can be sent straight to them */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-4">
            <label htmlFor={`${idPrefix}new-member-phone-input`} className="block font-semibold text-ink-soft mb-1">
              Phone (optional)
            </label>
            <div className="relative">
              <Phone className="w-3.5 h-3.5 text-ink-soft absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id={`${idPrefix}new-member-phone-input`}
                type="tel"
                placeholder="For sending the kiosk code"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full pl-8 pr-3 py-2 placeholder-ink-faint focus:outline-none min-w-0 bg-surface border border-line-control rounded-lg text-base text-ink focus:ring-2 focus:ring-gold/40 focus:border-gold"
              />
            </div>
          </div>
        </div>

        {showPermissions && (
          <fieldset className="min-w-0" disabled={isSubmitting}>
            <legend className="font-semibold text-ink-soft mb-1">Assign to</legend>
            <div className="rounded-xl border border-line bg-surface divide-y divide-line">
              {role === 'mashgiach' && (
                <label className="flex min-h-11 items-center gap-3 px-3 cursor-pointer text-base text-ink">
                  <input type="checkbox" name="pool" checked={assignment === null}
                    onChange={(e) => choose(e.target.checked ? null : [])}
                    className="size-5 shrink-0 accent-gold" />
                  Mashgiach Pool
                </label>
              )}
              {venues.map((venue) => (
                <label key={venue.id} className="flex min-h-11 items-center gap-3 px-3 cursor-pointer text-base text-ink">
                  <input type={role === 'manager' ? 'radio' : 'checkbox'}
                    name={`${idPrefix}establishment`} value={venue.id}
                    checked={picked.includes(venue.id)}
                    onChange={(e) => {
                      if (role === 'manager') choose([venue.id]);
                      else choose(e.target.checked ? [...picked, venue.id] : picked.filter((id) => id !== venue.id));
                    }}
                    className="size-5 shrink-0 accent-gold" />
                  <span className="min-w-0 break-words">{venue.name}</span>
                </label>
              ))}
            </div>
            {role !== 'manager' && factories.length > 0 && (
              <fieldset className="mt-3 min-w-0">
                <legend className="font-semibold text-ink-soft mb-1">Factories</legend>
                <div className="rounded-xl border border-line bg-surface divide-y divide-line">
                  {factories.map((factory) => (
                    <label key={factory.id} className="flex min-h-11 items-center gap-3 px-3 cursor-pointer text-base text-ink">
                      <input type="checkbox" name={`${idPrefix}factory`} value={factory.id}
                        checked={factoryIds.includes(factory.id)}
                        onChange={(e) => setFactoryIds(e.target.checked
                          ? [...factoryIds, factory.id] : factoryIds.filter((id) => id !== factory.id))}
                        className="size-5 shrink-0 accent-gold" />
                      <span className="min-w-0 break-words">{factory.name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {assignmentError && <p role="alert" className="mt-2 text-sm text-bad">{assignmentError}</p>}
          </fieldset>
        )}

        {/* Permission checkboxes for the new user */}
        <div className={`pt-2 border-t border-line flex flex-col sm:flex-row items-start sm:items-center ${showPermissions ? 'justify-between' : 'justify-end'} gap-3`}>
          {showPermissions && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-5">
            <span className="font-semibold text-ink-soft">
              Permissions:
            </span>
            <label className="inline-flex min-h-11 items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={canFill}
                onChange={(e) => setCanFill(e.target.checked)}
                className="w-4 h-4 accent-gold rounded border-line-control cursor-pointer"
              />
              <span className="text-ink-soft">
                Can Fill Up Tasks & Notes
              </span>
            </label>
            <label className="inline-flex min-h-11 items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={canAssign}
                onChange={(e) => setCanAssign(e.target.checked)}
                className="w-4 h-4 accent-gold rounded border-line-control cursor-pointer"
              />
              <span className="text-ink-soft">
                Can Assign / Add New Tasks
              </span>
            </label>
          </div>
          )}

          <button
            id={`${idPrefix}add-member-submit-btn`}
            type="submit"
            disabled={isSubmitting}
            className="pressable py-2 px-4 rounded-xl hover:brightness-105 disabled:opacity-50 font-bold flex items-center justify-center gap-1.5 e1 cursor-pointer shrink-0 bg-gold-deep text-paper"
          >
            <UserPlus className="w-4 h-4" />
            <span>{isSubmitting ? 'Creating link…' : 'Create invite link'}</span>
          </button>
          {onCancel && (
            <button type="button" data-add-member-cancel disabled={isSubmitting} onClick={onCancel}
              className="pressable py-2 px-4 rounded-xl border border-line-control bg-surface text-ink font-semibold cursor-pointer shrink-0 disabled:opacity-50">
              Cancel
            </button>
          )}
        </div>
      </form>
      )}
    </div>
  );
}
