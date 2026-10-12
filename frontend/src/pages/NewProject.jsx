import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, CheckCircle } from 'lucide-react';
import { projectsAPI } from '../services/api';
import { Button, Input, Textarea, Select, Card } from '../components/ui';

const STEPS = ['Room details', 'Style & budget', 'Requirements', 'Review'];

const ROOM_TYPES = [
  { value: 'bathroom', label: 'Bathroom' }, { value: 'kitchen', label: 'Kitchen' },
  { value: 'bedroom', label: 'Bedroom' }, { value: 'living_room', label: 'Living Room' },
  { value: 'full_home', label: 'Full Home' }, { value: 'basement', label: 'Basement' },
  { value: 'other', label: 'Other' },
];
const STYLES = [
  { value: '', label: 'No preference' },
  { value: 'modern', label: 'Modern' }, { value: 'traditional', label: 'Traditional' },
  { value: 'minimalist', label: 'Minimalist' }, { value: 'industrial', label: 'Industrial' },
  { value: 'scandinavian', label: 'Scandinavian' }, { value: 'bohemian', label: 'Bohemian' },
  { value: 'mid_century', label: 'Mid-Century Modern' },
];

export default function NewProject() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    defaultValues: { room_type: 'bathroom', style_preference: '', budget_min: '', budget_max: '' }
  });
  const formData = watch();

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const { data: project } = await projectsAPI.create(data);
      toast.success('Project created!');
      navigate(`/projects/${project.id}`);
    } catch (err) {
      const errs = err.response?.data;
      toast.error(errs ? Object.values(errs).flat().join(' ') : 'Failed to create project.');
      setSubmitting(false);
    }
  };

  return (
    <div style={{ padding: '32px 0', minHeight: '100vh' }}>
      <div className="container" style={{ maxWidth: 720 }}>
        <button onClick={() => navigate('/projects')} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-text-secondary)', fontSize: 14, background: 'none', border: 'none', cursor: 'pointer', marginBottom: 24 }}>
          <ArrowLeft size={16} /> Back
        </button>

        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, marginBottom: 8 }}>New renovation project</h1>
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: 32 }}>Tell us about your space so we can match you with the right designer and contractor.</p>

        {/* Step indicator */}
        <div style={{ display: 'flex', gap: 0, marginBottom: 36 }}>
          {STEPS.map((label, i) => (
            <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                {i > 0 && <div style={{ flex: 1, height: 2, background: i <= step ? 'var(--color-accent)' : 'var(--color-border)' }} />}
                <div style={{
                  width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 13, fontWeight: 600, flexShrink: 0,
                  background: i < step ? 'var(--color-green)' : i === step ? 'var(--color-accent)' : 'var(--color-surface-2)',
                  color: i <= step ? 'white' : 'var(--color-text-muted)',
                  border: i === step ? '2px solid var(--color-accent-dark)' : 'none',
                }}>
                  {i < step ? <CheckCircle size={14} /> : i + 1}
                </div>
                {i < STEPS.length - 1 && <div style={{ flex: 1, height: 2, background: i < step ? 'var(--color-accent)' : 'var(--color-border)' }} />}
              </div>
              <span style={{ fontSize: 11, color: i === step ? 'var(--color-accent-dark)' : 'var(--color-text-muted)', fontWeight: i === step ? 500 : 400 }}>{label}</span>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit(onSubmit)}>
          <Card style={{ padding: '28px 32px', marginBottom: 24 }}>

            {/* Step 0: Room details */}
            {step === 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <Input label="Project title *" placeholder="e.g. Master bathroom renovation" error={errors.title?.message}
                  {...register('title', { required: 'Title is required' })} />
                <Select label="Room type *" options={ROOM_TYPES} error={errors.room_type?.message}
                  {...register('room_type', { required: 'Required' })} />
                <Textarea label="Description" placeholder="Brief description of what you want to achieve..."
                  {...register('description')} />
                <Input label="Address *" placeholder="123 Main St" error={errors.address?.message}
                  {...register('address', { required: 'Address is required' })} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <Input label="City *" placeholder="New York" error={errors.city?.message}
                    {...register('city', { required: 'City is required' })} />
                  <Input label="ZIP code *" placeholder="10001" error={errors.zip_code?.message}
                    {...register('zip_code', { required: 'ZIP is required' })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  <Input label="Length (ft)" type="number" step="0.1" placeholder="12" {...register('room_length_ft')} />
                  <Input label="Width (ft)" type="number" step="0.1" placeholder="10" {...register('room_width_ft')} />
                  <Input label="Ceiling (ft)" type="number" step="0.1" placeholder="9" {...register('ceiling_height_ft')} />
                </div>
              </div>
            )}

            {/* Step 1: Style & budget */}
            {step === 1 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <Select label="Style preference" options={STYLES} {...register('style_preference')} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <Input label="Budget minimum ($) *" type="number" placeholder="10000" error={errors.budget_min?.message}
                    {...register('budget_min', { required: 'Required', min: { value: 1000, message: 'Min $1,000' } })} />
                  <Input label="Budget maximum ($) *" type="number" placeholder="25000" error={errors.budget_max?.message}
                    {...register('budget_max', { required: 'Required' })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <Input label="Desired start date" type="date" {...register('desired_start_date')} />
                  <Input label="Desired end date" type="date" {...register('desired_end_date')} />
                </div>
              </div>
            )}

            {/* Step 2: Requirements */}
            {step === 2 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <Textarea label="Must-haves" placeholder="e.g. Double vanity, heated floors, soaking tub, walk-in shower..."
                  rows={4} {...register('must_haves')} />
                <Textarea label="Deal-breakers" placeholder="e.g. No carpeting, no open shelving, must keep existing window..."
                  rows={3} {...register('deal_breakers')} />
              </div>
            )}

            {/* Step 3: Review */}
            {step === 3 && (
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 500, marginBottom: 20 }}>Review your project</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {[
                    ['Title', formData.title],
                    ['Room type', formData.room_type?.replace('_', ' ')],
                    ['Location', `${formData.city}, ${formData.zip_code}`],
                    ['Style', formData.style_preference || 'No preference'],
                    ['Budget', `$${Number(formData.budget_min || 0).toLocaleString()} – $${Number(formData.budget_max || 0).toLocaleString()}`],
                    ['Dimensions', formData.room_length_ft ? `${formData.room_length_ft} × ${formData.room_width_ft} ft` : 'Not specified'],
                  ].map(([label, val]) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--color-surface-2)', borderRadius: 8, fontSize: 14 }}>
                      <span style={{ color: 'var(--color-text-secondary)' }}>{label}</span>
                      <span style={{ fontWeight: 500, textTransform: 'capitalize' }}>{val || '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Navigation */}
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <Button type="button" variant="secondary" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
              <ArrowLeft size={16} /> Back
            </Button>
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={() => setStep((s) => s + 1)}>
                Next <ArrowRight size={16} />
              </Button>
            ) : (
              <Button type="submit" loading={submitting}>
                <CheckCircle size={16} /> Create project
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
