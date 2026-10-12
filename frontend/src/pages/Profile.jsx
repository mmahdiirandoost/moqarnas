import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';
import { authAPI } from '../services/api';
import { Button, Input, Textarea, Card } from '../components/ui';
import { User, Lock, Save } from 'lucide-react';

export default function Profile() {
  const { user, updateUser } = useAuthStore();
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const { register: reg, handleSubmit, formState: { errors } } = useForm({
    defaultValues: {
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      phone: user?.phone || '',
      bio: user?.bio || '',
      location: user?.location || '',
    },
  });

  const { register: regPw, handleSubmit: handlePw, reset: resetPw, watch, formState: { errors: pwErrors } } = useForm();
  const newPassword = watch('new_password');

  const onProfileSave = async (data) => {
    setSavingProfile(true);
    try {
      await updateUser(data);
      toast.success('Profile updated!');
    } catch {
      toast.error('Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const onPasswordSave = async (data) => {
    setSavingPassword(true);
    try {
      await authAPI.changePassword(data);
      toast.success('Password changed!');
      resetPw();
    } catch (err) {
      const msg = err.response?.data?.old_password?.[0] || err.response?.data?.detail || 'Failed to change password.';
      toast.error(msg);
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div style={{ padding: '32px 0' }}>
      <div className="container" style={{ maxWidth: 680 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, marginBottom: 28 }}>My Profile</h1>

        {/* Profile Info */}
        <Card style={{ padding: '28px 32px', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--color-accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <User size={20} color="var(--color-accent-dark)" />
            </div>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 500 }}>Personal information</h2>
              <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', textTransform: 'capitalize' }}>{user?.role} account · {user?.email}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onProfileSave)} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <Input label="First name" error={errors.first_name?.message}
                {...reg('first_name', { required: 'Required' })} />
              <Input label="Last name" error={errors.last_name?.message}
                {...reg('last_name', { required: 'Required' })} />
            </div>
            <Input label="Phone" type="tel" placeholder="+1 (555) 000-0000" {...reg('phone')} />
            <Input label="Location" placeholder="City, Country" {...reg('location')} />
            <Textarea label="Bio" placeholder="A short bio about yourself..." rows={3} {...reg('bio')} />
            <Button type="submit" loading={savingProfile} style={{ alignSelf: 'flex-start' }}>
              <Save size={15} /> Save changes
            </Button>
          </form>
        </Card>

        {/* Change Password */}
        <Card style={{ padding: '28px 32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--color-surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lock size={18} color="var(--color-text-secondary)" />
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 500 }}>Change password</h2>
          </div>

          <form onSubmit={handlePw(onPasswordSave)} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Input label="Current password" type="password" placeholder="••••••••"
              error={pwErrors.old_password?.message}
              {...regPw('old_password', { required: 'Required' })} />
            <Input label="New password" type="password" placeholder="Min 8 characters"
              error={pwErrors.new_password?.message}
              {...regPw('new_password', { required: 'Required', minLength: { value: 8, message: 'Min 8 characters' } })} />
            <Input label="Confirm new password" type="password" placeholder="••••••••"
              error={pwErrors.new_password_confirm?.message}
              {...regPw('new_password_confirm', {
                required: 'Required',
                validate: v => v === newPassword || 'Passwords do not match',
              })} />
            <Button type="submit" variant="secondary" loading={savingPassword} style={{ alignSelf: 'flex-start' }}>
              <Lock size={15} /> Update password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
