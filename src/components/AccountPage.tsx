import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, LogOut, PawPrint, Save, UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';
import AuthPage from './AuthPage';
import ArcadeAtmosphere from './ArcadeAtmosphere';

const ROLE_OPTIONS = [
  ['fan', 'YES, I WANT TO BE A FAN'], ['artist', 'I AM AN ARTIST / PERFORMER'], ['producer', 'I AM A PRODUCER / BEATMAKER'], ['dj', 'I AM A DJ'], ['musician', 'I AM A MUSICIAN'], ['lyricist', 'I AM A LYRICIST / SONGWRITER'], ['visual_creator', 'I CREATE VIDEO OR VISUAL ART'], ['parent', 'I AM A PARENT'], ['explorer', 'I AM JUST EXPLORING'],
] as const;
interface Family { id: string; slug: string; name: string; description: string; active: boolean }
interface AnimalVariant { id: string; family_id: string; slug: string; name: string; style_key: string }
interface AnimalAsset { id: string; variant_id: string; asset_type: 'avatar' | 'character' | 'profile_pet'; storage_path: string; alt_text: string }
interface ProfileForm { username: string; display_name: string; artist_name: string; profile_type: 'fan' | 'artist'; short_bio: string; country_code: string; public_status: 'private' | 'unlisted' | 'published'; onboarding_step: number }
const emptyForm: ProfileForm = { username: '', display_name: '', artist_name: '', profile_type: 'fan', short_bio: '', country_code: '', public_status: 'private', onboarding_step: 1 };

export default function AccountPage({ authMode = 'login' }: { authMode?: 'login' | 'signup' | 'forgot' | 'reset' }) {
  const { user, loading, signOut } = useAuth();
  if (loading) return <div className="min-h-screen bg-black text-white flex items-center justify-center">Loading account...</div>;
  if (!user) return <AuthPage initialMode={authMode} />;
  return <ProfileBuilder userId={user.id} email={user.email ?? ''} onSignOut={signOut} />;
}

function ProfileBuilder({ userId, email, onSignOut }: { userId: string; email: string; onSignOut: () => Promise<void> }) {
  const [form, setForm] = useState<ProfileForm>(emptyForm);
  const [roles, setRoles] = useState<string[]>(['fan']);
  const [details, setDetails] = useState({ fan_music_statement: '', proudest_project: '', world_choice: '' });
  const [families, setFamilies] = useState<Family[]>([]);
  const [variants, setVariants] = useState<AnimalVariant[]>([]);
  const [assets, setAssets] = useState<AnimalAsset[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from('profiles').select('username, display_name, artist_name, profile_type, short_bio, country_code, public_status, onboarding_step').eq('user_id', userId).maybeSingle(),
      supabase.from('profile_roles').select('role_key').eq('user_id', userId),
      supabase.from('profile_details').select('fan_music_statement, proudest_project, world_choice').eq('user_id', userId).maybeSingle(),
      supabase.from('animal_families').select('id, slug, name, description, active').order('sort_order'),
      supabase.from('animal_variants').select('id, family_id, slug, name, style_key').order('sort_order'),
      supabase.from('animal_assets').select('id, variant_id, asset_type, storage_path, alt_text').order('asset_type'),
      supabase.from('user_animal_selection').select('variant_id').eq('user_id', userId).maybeSingle(),
    ]).then(([profileResult, rolesResult, detailResult, animalResult, variantResult, assetResult, selectionResult]) => {
      if (!active) return;
      if (profileResult.data) setForm({ ...emptyForm, username: profileResult.data.username, display_name: profileResult.data.display_name, artist_name: profileResult.data.artist_name ?? '', profile_type: profileResult.data.profile_type === 'artist' ? 'artist' : 'fan', short_bio: profileResult.data.short_bio ?? '', country_code: profileResult.data.country_code ?? '', public_status: profileResult.data.public_status === 'published' || profileResult.data.public_status === 'unlisted' ? profileResult.data.public_status : 'private', onboarding_step: profileResult.data.onboarding_step });
      if (rolesResult.data?.length) setRoles(rolesResult.data.map(role => role.role_key));
      if (detailResult.data) setDetails({ fan_music_statement: detailResult.data.fan_music_statement ?? '', proudest_project: detailResult.data.proudest_project ?? '', world_choice: detailResult.data.world_choice ?? '' });
      setFamilies((animalResult.data ?? []) as Family[]);
      setVariants((variantResult.data ?? []) as AnimalVariant[]);
      setAssets((assetResult.data ?? []) as AnimalAsset[]);
      setSelectedVariantId(selectionResult.data?.variant_id ?? '');
      setStep(profileResult.data?.onboarding_step ?? 1);
      setLoading(false);
    });
    return () => { active = false; };
  }, [userId]);

  const selectedCreator = roles.some(role => ['artist', 'producer', 'dj', 'musician', 'lyricist', 'visual_creator'].includes(role));
  const profileType: 'fan' | 'artist' = selectedCreator ? 'artist' : 'fan';
  const toggleRole = (role: string) => setRoles(current => role === 'explorer' ? (current.includes('explorer') ? [] : ['explorer']) : current.filter(value => value !== 'explorer').includes(role) ? current.filter(value => value !== role) : [...current.filter(value => value !== 'explorer'), role]);
  const save = async (nextStep: number, publish = false) => {
    setSaving(true); setError(''); setNotice('');
    const nextForm = { ...form, profile_type: profileType, onboarding_step: nextStep, public_status: publish ? 'published' : form.public_status };
    const selectedAssets = assets.filter(asset => asset.variant_id === selectedVariantId);
    const selectedAssetId = (type: AnimalAsset['asset_type']) => selectedAssets.find(asset => asset.asset_type === type)?.id ?? null;
    const { error: profileError } = await supabase.from('profiles').upsert({ user_id: userId, ...nextForm, artist_name: nextForm.artist_name || null, country_code: nextForm.country_code.toUpperCase() || null, short_bio: nextForm.short_bio || null, avatar_asset_id: selectedAssetId('avatar'), character_asset_id: selectedAssetId('character'), profile_pet_asset_id: selectedAssetId('profile_pet') });
    if (profileError) { setError(profileError.message.toLowerCase().includes('reserved') ? 'That username is reserved. Choose another.' : profileError.code === '23505' ? 'That username is already taken.' : 'We could not save your profile. Please try again.'); setSaving(false); return; }
    if (nextStep >= 2) await supabase.from('profile_details').upsert({ user_id: userId, ...details });
    if (selectedVariantId && selectedAssets.length === 3) {
      const selectedFamilyId = variants.find(variant => variant.id === selectedVariantId)?.family_id;
      if (selectedFamilyId) await supabase.from('user_animal_selection').upsert({ user_id: userId, family_id: selectedFamilyId, variant_id: selectedVariantId, avatar_asset_id: selectedAssetId('avatar'), character_asset_id: selectedAssetId('character'), profile_pet_asset_id: selectedAssetId('profile_pet') });
    }
    if (nextStep === 1) {
      await supabase.from('profile_roles').delete().eq('user_id', userId).in('role_key', ROLE_OPTIONS.map(([key]) => key));
      await supabase.from('profile_roles').insert(roles.map(role_key => ({ user_id: userId, role_key, public: true, verified: false })));
    }
    setForm(nextForm); setStep(nextStep); setNotice(publish ? 'Your profile is now published.' : 'Saved. You can return anytime to continue.'); setSaving(false);
  };
  const steps = useMemo(() => ['WHO ARE YOU', 'YOUR PROFILE', 'CHOOSE YOUR DISPLAY', 'PREVIEW'], []);
  if (loading) return <div className="min-h-screen bg-black text-white flex items-center justify-center">Loading your profile...</div>;
  return <div className="min-h-screen bg-black text-white relative"><ArcadeAtmosphere /><div className="relative z-10 mx-auto max-w-5xl px-5 py-8"><div className="flex items-center justify-between"><div className="flex items-center gap-4"><a href="/" className="text-[10px] font-press-start text-zinc-500 hover:text-teal-300">← BACK</a>{form.public_status === 'published' && form.username && <a href={`/profiles/${form.username}`} className="text-[10px] font-press-start text-teal-300 hover:text-pink-300">VIEW PROFILE</a>}</div><button onClick={onSignOut} className="flex items-center gap-2 text-xs text-zinc-500 hover:text-pink-300"><LogOut size={14} /> Sign out</button></div><div className="my-10 text-center"><p className="font-press-start text-xs text-teal-300">ACCOUNT · {email}</p><h1 className="mt-4 font-press-start text-xl leading-relaxed text-white sm:text-3xl">BUILD YOUR 8+ PROFILE</h1></div><div className="mb-8 grid grid-cols-4 gap-2">{steps.map((label, index) => <div key={label} className={`rounded-lg border p-3 text-center ${step === index + 1 ? 'border-pink-400 bg-pink-400/10 text-pink-200' : step > index + 1 ? 'border-teal-400/50 text-teal-200' : 'border-white/10 text-zinc-600'}`}><div className="font-press-start text-sm">{index + 1}</div><p className="mt-2 hidden text-[8px] leading-relaxed sm:block">{label}</p></div>)}</div><div className="fan-pixel-border rounded-2xl p-5 sm:p-8" style={{ borderColor: 'rgba(45,212,191,0.35)', background: 'rgba(7,7,7,0.92)' }}>{step === 1 && <section><StepHeading title="WHO ARE YOU?" text="Pick everything that sounds like you. You can be more than one." /><div className="grid gap-3 sm:grid-cols-2">{ROLE_OPTIONS.map(([key, label]) => <button key={key} onClick={() => toggleRole(key)} className={`rounded-xl border p-4 text-left text-sm transition ${roles.includes(key) ? 'border-pink-400 bg-pink-400/15 text-white' : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-teal-300/50'}`}><span className="mr-3 inline-flex h-5 w-5 items-center justify-center rounded border border-current align-middle">{roles.includes(key) && <Check size={14} />}</span>{label}</button>)}</div><div className="mt-8 grid gap-4 sm:grid-cols-2"><Field label="USERNAME" value={form.username} onChange={value => setForm(current => ({ ...current, username: value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))} placeholder="your_handle" maxLength={24} /><Field label="DISPLAY NAME" value={form.display_name} onChange={value => setForm(current => ({ ...current, display_name: value }))} placeholder="What people call you" maxLength={40} /></div></section>}{step === 2 && <section><StepHeading title={profileType === 'artist' ? 'YOUR ARTIST PROFILE' : 'YOUR FAN PROFILE'} text="Keep it honest, kind, and easy for the community to understand." />{profileType === 'artist' && <Field label="ARTIST / CREATOR NAME" value={form.artist_name} onChange={value => setForm(current => ({ ...current, artist_name: value }))} placeholder="Optional stage name" maxLength={60} />}<label className="mt-5 block"><span className="font-press-start text-[9px] text-teal-300">SHORT BIO</span><textarea value={form.short_bio} onChange={event => setForm(current => ({ ...current, short_bio: event.target.value }))} maxLength={500} className="mt-2 min-h-32 w-full rounded-lg border border-white/15 bg-white/5 p-3 text-sm text-white outline-none focus:border-teal-300" placeholder="Tell the community about your music world..." /></label><div className="mt-5 grid gap-4 sm:grid-cols-2"><Field label="MUSIC MAKES ME..." value={details.fan_music_statement} onChange={value => setDetails(current => ({ ...current, fan_music_statement: value }))} maxLength={200} /><Field label="BUNNY.LAND, DACHSHUND.LAND, BOTH, OR EXPLORING?" value={details.world_choice} onChange={value => setDetails(current => ({ ...current, world_choice: value }))} maxLength={200} /></div><label className="mt-5 block"><span className="font-press-start text-[9px] text-teal-300">PROUDEST PROJECT OR MUSIC MEMORY</span><textarea value={details.proudest_project} onChange={event => setDetails(current => ({ ...current, proudest_project: event.target.value }))} maxLength={200} className="mt-2 min-h-24 w-full rounded-lg border border-white/15 bg-white/5 p-3 text-sm text-white outline-none focus:border-teal-300" /></label></section>}{step === 3 && <section><StepHeading title="CHOOSE YOUR DISPLAY" text="Pick the animal style that represents you. You can change it later from your account." />{variants.length === 0 ? <div className="fan-pixel-border rounded-xl p-6 text-center"><PawPrint className="mx-auto mb-4 text-pink-300" size={42} /><p className="font-press-start text-xs text-white">ANIMAL LIBRARY LOADING</p><p className="mt-3 text-sm leading-relaxed text-zinc-400">Approved animal displays will appear here shortly.</p></div> : <div className="grid gap-4 sm:grid-cols-2">{families.filter(family => family.active !== false).flatMap(family => variants.filter(variant => variant.family_id === family.id)).map(variant => { const avatar = assets.find(asset => asset.variant_id === variant.id && asset.asset_type === 'avatar'); const selected = selectedVariantId === variant.id; return <button key={variant.id} type="button" onClick={() => setSelectedVariantId(variant.id)} className={`rounded-xl border p-4 text-left transition hover:-translate-y-1 ${selected ? 'border-pink-400 bg-pink-400/15' : 'border-white/10 bg-white/[0.03] hover:border-teal-300/50'}`}><div><div className="mb-4 grid grid-cols-3 gap-2">{(['avatar', 'character', 'profile_pet'] as const).map(type => { const asset = assets.find(item => item.variant_id === variant.id && item.asset_type === type); return <div key={type} className="overflow-hidden rounded-lg bg-teal-400/10"><img src={asset ? `/${asset.storage_path}` : ''} alt={asset?.alt_text ?? `${variant.name} ${type}`} className="aspect-square h-full w-full object-contain" /></div>; })}</div><div className="flex items-center justify-between gap-3"><div><p className="font-press-start text-xs text-white">{variant.name}</p><p className="mt-2 text-xs uppercase tracking-widest text-teal-300">{variant.style_key}</p></div><p className="text-right text-xs text-zinc-400">{selected ? 'Selected set' : 'Choose this set'}</p></div></div></button>; })}</div>}</section>}{step === 4 && <section><StepHeading title="PREVIEW & PRIVACY" text="Review the information that will be visible when you publish." /><div className="rounded-xl border border-white/10 bg-white/[0.03] p-5"><div className="flex items-start gap-4"><div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-teal-400/10">{assets.find(asset => asset.variant_id === selectedVariantId && asset.asset_type === 'avatar') ? <img src={`/${assets.find(asset => asset.variant_id === selectedVariantId && asset.asset_type === 'avatar')?.storage_path}`} alt="Selected animal avatar" className="h-full w-full object-contain" /> : <UserRound className="text-teal-300" />}</div><div><p className="text-xs text-teal-300">@{form.username || 'your_handle'}</p><h2 className="mt-2 font-press-start text-sm text-white">{form.display_name || 'Your display name'}</h2><p className="mt-2 text-xs text-zinc-400">{form.short_bio || 'Your bio will appear here.'}</p></div></div></div><label className="mt-5 flex items-center gap-3 text-sm text-zinc-300"><input type="checkbox" checked={form.public_status === 'published'} onChange={event => setForm(current => ({ ...current, public_status: event.target.checked ? 'published' : 'private' }))} className="h-4 w-4 accent-pink-400" /> Publish my profile to the public 8+ directory</label></section>}<div className="mt-8 flex flex-wrap items-center justify-between gap-3">{step > 1 ? <button onClick={() => setStep(current => current - 1)} className="fan-arcade-btn" style={{ borderColor: '#71717a', color: '#d4d4d8' }}><ChevronLeft size={14} /> BACK</button> : <span />}{step < 4 ? <button disabled={saving} onClick={() => save(step + 1)} className="fan-arcade-btn" style={{ borderColor: '#2dd4bf', color: '#99f6e4' }}><Save size={14} /> {saving ? 'SAVING' : 'SAVE & CONTINUE'} <ChevronRight size={14} /></button> : <button disabled={saving} onClick={() => save(4, true)} className="fan-arcade-btn" style={{ borderColor: '#ec4899', color: '#f9a8d4' }}><Check size={14} /> {saving ? 'PUBLISHING' : 'PUBLISH PROFILE'}</button>}</div>{error && <p className="mt-5 text-sm text-red-300">{error}</p>}{notice && <div className="mt-5 flex flex-wrap items-center gap-4"><p className="text-sm text-teal-200">{notice}</p>{form.public_status === 'published' && form.username && <a href={`/profiles/${form.username}`} className="rounded-lg border border-pink-400/60 px-3 py-2 text-[10px] font-press-start text-pink-200 transition hover:bg-pink-400/10">VIEW MY PROFILE</a>}</div>}</div></div></div>;
}

function StepHeading({ title, text }: { title: string; text: string }) { return <div className="mb-7"><h2 className="font-press-start text-base leading-relaxed text-white sm:text-lg">{title}</h2><p className="mt-3 text-sm leading-relaxed text-zinc-400">{text}</p></div>; }
function Field({ label, value, onChange, placeholder, maxLength }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; maxLength?: number }) { return <label className="block"><span className="font-press-start text-[9px] text-teal-300">{label}</span><input value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} maxLength={maxLength} className="mt-2 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-3 text-sm text-white outline-none focus:border-teal-300" /></label>; }
