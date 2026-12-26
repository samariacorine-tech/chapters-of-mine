// Sign-in screens: create an account, sign in, change password, sign out.
import { esc } from '../util.js';
import { icon } from '../sections.js';
import { cloud, createAccount, signIn, signOut, changePassword, sendPasswordReset, syncNow } from '../sync.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';
import { render as rerender } from '../state.js';

const PRIVACY = 'Your notebook is locked with your password on this device before it goes online, so nobody else can read it, not even Google. If you forget your password, the online copy cannot be opened, so keep making backups too.';

export function syncStatusText() {
  if (!cloud.signedIn) return 'Off';
  if (cloud.needsSignIn) return 'Sign in again to keep syncing';
  if (cloud.status === 'syncing') return 'Syncing…';
  if (cloud.status === 'offline') return 'Offline. Changes will sync when you are back online.';
  if (cloud.status === 'error') return cloud.message || 'Sync paused';
  if (!cloud.lastSync) return 'Ready';
  const mins = Math.round((Date.now() - new Date(cloud.lastSync)) / 60000);
  return `Synced ${mins < 1 ? 'just now' : mins === 1 ? '1 minute ago' : mins < 60 ? `${mins} minutes ago` : new Date(cloud.lastSync).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`;
}

const done = () => rerender({ keepScroll: true });

/** `create` true makes a new account; otherwise signs in. */
export function openAccountSheet({ create = false, email = '', onDone } = {}) {
  let creating = create;
  let needsOld = false;
  openSheet({
    title: create ? 'Create Your Account' : 'Sign In',
    build(sheet, close) {
      const body = sheet.querySelector('.sheet-body');
      const draw = (keep = {}) => {
        sheet.querySelector('.sheet-head h2').textContent = creating ? 'Create Your Account' : 'Sign In';
        body.innerHTML = `
          <form class="form-group account-form" data-account novalidate>
            <p class="field-note">${creating ? 'One account keeps your notebook the same on your iPad, phone and any other device you sign in on.' : 'Sign in with the email and password you used on your other device.'}</p>
            <label class="field"><span>Email</span><input id="ac-email" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" value="${esc(keep.email ?? email)}"></label>
            <label class="field"><span>Password</span><input id="ac-pass" type="password" autocomplete="${creating ? 'new-password' : 'current-password'}" value="${esc(keep.pass || '')}"></label>
            ${creating ? `<label class="field"><span>Type it again</span><input id="ac-pass2" type="password" autocomplete="new-password"></label>` : ''}
            ${needsOld ? `<label class="field"><span>Your old password</span><input id="ac-old" type="password" autocomplete="off"></label>
              <p class="field-note">Your online notebook is still locked with the password you had before. Enter it once to move the lock to your new password.</p>` : ''}
            <p class="form-error" id="ac-error" role="alert"></p>
            <p class="privacy small">${icon('shield', 18)} <span>${esc(PRIVACY)}</span></p>
            <div class="event-actions">
              <button type="button" class="btn ghost" data-switch>${creating ? 'I already have an account' : 'Create an account'}</button>
              <button type="submit" class="btn primary">${creating ? 'Create Account' : 'Sign In'}</button>
            </div>
            ${creating ? '' : '<button type="button" class="text-btn small" data-forgot>Forgot password?</button>'}
          </form>`;
      };
      draw();
      const err = t => { body.querySelector('#ac-error').textContent = t; };
      const val = id => body.querySelector(id)?.value || '';

      body.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-switch')) { creating = !creating; needsOld = false; draw({ email: val('#ac-email') }); }
        else if (b.hasAttribute('data-forgot')) {
          const em = val('#ac-email').trim();
          if (!em) { err('Type your email first, then tap Forgot password.'); return; }
          const ok = await confirmDialog({ title: 'Reset your password?', message: 'We will email you a link to choose a new password. Your online notebook stays locked with your old password until you sign in again here with the new one on a device that is still signed in, or enter your old password once.', confirm: 'Send Email', destructive: false });
          if (!ok) return;
          try { await sendPasswordReset(em); toast('Check your email for the reset link'); } catch (x) { err(x.message); }
        }
      });

      body.addEventListener('submit', async e => {
        e.preventDefault();
        const em = val('#ac-email').trim(), pw = val('#ac-pass');
        if (!/^\S+@\S+\.\S+$/.test(em)) { err('Please check the email address.'); return; }
        if (creating && pw.length < 8) { err('Please use at least 8 characters for your password.'); return; }
        if (creating && pw !== val('#ac-pass2')) { err('The two passwords do not match.'); return; }
        if (!pw) { err('Please enter your password.'); return; }
        const btn = body.querySelector('[type="submit"]');
        btn.disabled = true; btn.textContent = creating ? 'Creating…' : 'Signing in…';
        try {
          if (creating) {
            await createAccount(em, pw);
            close(); toast('Your account is ready. Your notebook is now online.'); onDone?.(); done();
            return;
          }
          let r = await signIn(em, pw, { oldPassword: val('#ac-old') });
          if (r?.choose) {
            const mode = await chooseMerge();
            if (!mode) { btn.disabled = false; btn.textContent = 'Sign In'; return; }
            r = await signIn(em, pw, { mode, oldPassword: val('#ac-old') });
          }
          close(); toast('Signed in. Your notebook is up to date.'); onDone?.(); done();
        } catch (x) {
          if (x.code === 'NEEDS_OLD') { needsOld = true; draw({ email: em, pass: pw }); err(x.message); return; }
          err(x.message);
          btn.disabled = false; btn.textContent = creating ? 'Create Account' : 'Sign In';
        }
      });
      setTimeout(() => body.querySelector(email ? '#ac-pass' : '#ac-email')?.focus(), 50);
    }
  });
}

/** This device already has entries: keep them alongside the online notebook, or use only the online one. */
function chooseMerge() {
  return new Promise(resolve => {
    let picked = null;
    openSheet({
      title: 'This Device Has Entries',
      onClose: () => resolve(picked),
      build(sheet, close) {
        sheet.querySelector('.sheet-body').innerHTML = `
          <div class="form-group">
            <p>This device already has its own entries. What would you like to do with them?</p>
            <button class="choice" data-mode="combine"><strong>Combine them</strong><span>Keep these entries and add your online notebook. Both devices will then have everything.</span></button>
            <button class="choice" data-mode="replace"><strong>Use only my online notebook</strong><span>Remove this device's entries and show the online notebook instead.</span></button>
          </div>`;
        sheet.addEventListener('click', async e => {
          const b = e.target.closest('[data-mode]');
          if (!b) return;
          if (b.dataset.mode === 'replace') {
            const ok = await confirmDialog({ title: 'Remove this device’s entries?', message: 'Entries that exist only on this device will be removed. Make a backup first if you might want them.', confirm: 'Use Online Notebook' });
            if (!ok) return;
          }
          picked = b.dataset.mode;
          close();
        });
      }
    });
  });
}

export function openChangePasswordSheet() {
  openSheet({
    title: 'Change Password',
    build(sheet, close) {
      const body = sheet.querySelector('.sheet-body');
      body.innerHTML = `
        <form class="form-group" data-cp novalidate>
          <label class="field"><span>Current password</span><input id="cp-old" type="password" autocomplete="current-password"></label>
          <label class="field"><span>New password</span><input id="cp-new" type="password" autocomplete="new-password"></label>
          <label class="field"><span>Type it again</span><input id="cp-new2" type="password" autocomplete="new-password"></label>
          <p class="form-error" id="cp-error" role="alert"></p>
          <p class="field-note">Your other devices will ask you to sign in again with the new password.</p>
          <div class="event-actions"><button class="btn primary" type="submit">Change Password</button></div>
        </form>`;
      body.querySelector('[data-cp]').addEventListener('submit', async e => {
        e.preventDefault();
        const v = id => body.querySelector(id).value;
        const er = body.querySelector('#cp-error');
        if (v('#cp-new').length < 8) { er.textContent = 'Please use at least 8 characters.'; return; }
        if (v('#cp-new') !== v('#cp-new2')) { er.textContent = 'The two passwords do not match.'; return; }
        try { await changePassword(v('#cp-old'), v('#cp-new')); close(); toast('Password changed'); }
        catch (x) { er.textContent = x.message; }
      });
    }
  });
}

export function openSignOutSheet() {
  openSheet({
    title: 'Sign Out',
    build(sheet, close) {
      sheet.querySelector('.sheet-body').innerHTML = `
        <div class="form-group">
          <p>Your online notebook stays safe in your account either way.</p>
          <button class="choice" data-out="keep"><strong>Sign out and keep a copy here</strong><span>This device keeps its entries but stops syncing.</span></button>
          <button class="choice" data-out="remove"><strong>Sign out and remove it from this device</strong><span>Good for a shared or borrowed device.</span></button>
        </div>`;
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('[data-out]');
        if (!b) return;
        if (b.dataset.out === 'remove') {
          const ok = await confirmDialog({ title: 'Remove the notebook from this device?', message: 'Everything synced will still be in your account. Anything not yet synced will be lost.', confirm: 'Sign Out and Remove' });
          if (!ok) return;
        }
        await signOut({ removeLocal: b.dataset.out === 'remove' });
        close(); toast('Signed out'); done();
      });
    }
  });
}

export async function syncNowAndTell() {
  await syncNow();
  toast(cloud.status === 'idle' ? 'Your notebook is up to date' : syncStatusText());
}
