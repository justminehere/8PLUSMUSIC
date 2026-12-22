import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, ExternalLink, Flag, Heart, Search, Shield, UserRound, UserRoundX } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';
import ArcadeAtmosphere from './ArcadeAtmosphere';

interface AnimalAsset {
  id: string;
  asset_type: 'avatar' | 'character' | 'profile_pet';
  storage_path: string;
  alt_text: string;
}

interface PublicProfile {
  username: string;
  display_name: string;
  profile_type: 'fan' | 'artist';
  artist_name: string | null;
  profile_photo_path: string | null;
  primary_profile_image_type: 'real_photo' | 'animal_avatar';
  avatar_asset_id: string | null;
  character_asset_id: string | null;
  profile_pet_asset_id: string | null;
  short_bio: string | null;
  country_code: string | null;
  profile_theme: string | null;
  created_at: string;
  roles: Array<{ role_key: string; verified: boolean }>;
}

function ProfileCard({ profile }: { profile: PublicProfile }) {
  return <a href={`/profiles/${profile.username}`} className="fan-pixel-border rounded-xl p-4 transition hover:-translate-y-1 hover:border-pink-400/70" style={{ borderColor: 'rgba(45,212,191,0.24)', background: 'rgba(8,8,8,0.82)' }}>
    <div className="mb-4 flex aspect-square items-center justify-center rounded-lg border border-white/10 bg-gradient-to-br from-pink-500/15 to-teal-400/10"><UserRound size={48} className="text-teal-300" /></div>
    <p className="font-press-start text-[10px] text-white">{profile.display_name}</p>
    <p className="mt-2 text-xs text-teal-300">@{profile.username}</p>
    <div className="mt-3 flex flex-wrap gap-1.5">{profile.roles.slice(0, 3).map(role => <span key={role.role_key} className="rounded-full border border-pink-400/30 px-2 py-1 text-[9px] text-pink-200">{role.role_key.replace('_', ' ')}</span>)}</div>
  </a>;
}

export function ProfilesDirectory() {
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    supabase.from('public_profiles').select('*').order('display_name').limit(48).then(({ data, error: queryError }) => {
      if (!active) return;
      if (queryError) setError('Profiles are temporarily unavailable.');
      setProfiles((data ?? []) as PublicProfile[]);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);
  const filtered = profiles.filter(profile => `${profile.display_name} ${profile.username}`.toLowerCase().includes(search.toLowerCase().trim()));
  return <ProfileShell title="8+ PROFILES"><div className="mx-auto max-w-6xl px-5 pb-16"><div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><p className="max-w-xl text-sm leading-relaxed text-zinc-400">Meet the people making, discovering, and celebrating music in the 8PlusMusic world.</p><div className="relative w-full sm:max-w-xs"><Search size={16} className="absolute left-3 top-3 text-zinc-500" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search profiles" className="w-full rounded-lg border border-white/15 bg-white/5 py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-teal-300" /></div></div>{error && <p className="mb-6 text-sm text-red-300">{error}</p>}{loading ? <p className="text-sm text-zinc-500">Loading public profiles...</p> : filtered.length === 0 ? <div className="fan-pixel-border rounded-xl p-10 text-center"><UserRoundX className="mx-auto mb-4 text-zinc-600" size={36} /><p className="font-press-start text-xs text-zinc-400">NO PUBLIC PROFILES YET</p><p className="mt-3 text-sm text-zinc-500">Be one of the first to publish an 8+ profile.</p></div> : <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{filtered.map(profile => <ProfileCard key={profile.username} profile={profile} />)}</div>}</div></ProfileShell>;
}

export function PublicProfile({ username }: { username: string }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [profileAssets, setProfileAssets] = useState<AnimalAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      const { data } = await supabase.from('public_profiles').select('*').eq('username', username.toLowerCase()).maybeSingle();
      if (!active) return;
      const nextProfile = (data as PublicProfile | null) ?? null;
      setProfile(nextProfile);
      if (nextProfile) {
        const assetIds = [nextProfile.avatar_asset_id, nextProfile.character_asset_id, nextProfile.profile_pet_asset_id].filter((id): id is string => Boolean(id));
        if (assetIds.length > 0) {
          const { data: assetData } = await supabase.from('animal_assets').select('id, asset_type, storage_path, alt_text').in('id', assetIds);
          if (active) setProfileAssets((assetData ?? []) as AnimalAsset[]);
        }
      }
      setLoading(false);
    };
    loadProfile();
    return () => { active = false; };
  }, [username]);
  const avatarAsset = profileAssets.find(asset => asset.id === profile?.avatar_asset_id);
  const characterAsset = profileAssets.find(asset => asset.id === profile?.character_asset_id);
  const profilePetAsset = profileAssets.find(asset => asset.id === profile?.profile_pet_asset_id);
  const report = async () => {
    if (!user || !profile) return;
    const { error } = await supabase.rpc('submit_profile_report', { p_username: profile.username, p_reason: 'profile_report', p_details: message.trim() || null });
    setMessage(error ? 'Unable to send the report right now.' : 'Thanks. Your report was sent to the moderation team.');
    setReportOpen(false);
  };
  return <ProfileShell title={profile?.display_name ?? 'PUBLIC PROFILE'}>{loading ? <div className="mx-auto max-w-5xl px-5 py-12 text-zinc-400">Loading profile...</div> : !profile ? <div className="mx-auto max-w-5xl px-5 py-12"><div className="fan-pixel-border rounded-xl p-10 text-center"><p className="font-press-start text-xs text-pink-300">PROFILE NOT FOUND</p><p className="mt-3 text-sm text-zinc-500">This profile may be private or no longer published.</p></div></div> : <div className="mx-auto grid max-w-5xl gap-6 px-5 pb-16 lg:grid-cols-[0.8fr_1.2fr]"><div className="fan-pixel-border rounded-2xl p-5" style={{ borderColor: 'rgba(236,72,153,0.4)', background: 'rgba(10,10,10,0.88)' }}><div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-pink-500/20 to-teal-400/10">{avatarAsset ? <img src={`/${avatarAsset.storage_path}`} alt={avatarAsset.alt_text} className="h-full w-full object-contain" /> : <UserRound size={96} className="text-teal-300" />}</div><p className="mt-5 text-sm text-teal-300">@{profile.username}</p><h1 className="mt-2 font-press-start text-xl leading-relaxed text-white">{profile.display_name}</h1>{profile.artist_name && <p className="mt-2 text-sm text-pink-300">{profile.artist_name}</p>}<div className="mt-5 flex flex-wrap gap-2">{profile.roles.map(role => <span key={role.role_key} className="rounded-full border border-teal-300/30 px-3 py-1.5 text-xs text-teal-200">{role.verified && <Shield size={12} className="mr-1 inline" />}{role.role_key.replace('_', ' ')}</span>)}</div><div className="mt-6 flex flex-wrap gap-2"><button className="fan-arcade-btn" style={{ borderColor: '#ec4899', color: '#f9a8d4' }}><Heart size={14} /> FOLLOW</button><button className="fan-arcade-btn" style={{ borderColor: '#2dd4bf', color: '#99f6e4' }}><ExternalLink size={14} /> SHARE</button>{user && <button onClick={() => setReportOpen(value => !value)} className="fan-arcade-btn" style={{ borderColor: '#71717a', color: '#d4d4d8' }}><Flag size={14} /> REPORT</button>}</div></div><div className="fan-pixel-border rounded-2xl p-6" style={{ borderColor: 'rgba(45,212,191,0.28)', background: 'rgba(10,10,10,0.88)' }}><p className="font-press-start text-[10px] text-teal-300">ABOUT THIS 8+ PROFILE</p><p className="mt-5 text-base leading-relaxed text-zinc-300">{profile.short_bio || 'This profile is ready to share more about its music world.'}</p>{(characterAsset || profilePetAsset) && <div className="mt-8"><p className="font-press-start text-[10px] text-pink-300">MY 8+ DISPLAY SET</p><div className="mt-4 grid grid-cols-2 gap-3">{[characterAsset, profilePetAsset].filter((asset): asset is AnimalAsset => Boolean(asset)).map(asset => <div key={asset.id} className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]"><img src={`/${asset.storage_path}`} alt={asset.alt_text} className="aspect-square w-full object-contain" /></div>)}</div></div>}{profile.country_code && <p className="mt-6 text-xs text-zinc-500">From {profile.country_code}</p>}{reportOpen && <div className="mt-8 rounded-xl border border-white/10 bg-white/5 p-4"><p className="mb-3 text-sm text-zinc-300">Tell us what needs attention.</p><textarea value={message} onChange={event => setMessage(event.target.value)} className="min-h-24 w-full rounded-lg border border-white/15 bg-black p-3 text-sm text-white outline-none focus:border-pink-300" /><button onClick={report} className="mt-3 rounded-lg border border-pink-400/50 px-4 py-2 text-xs text-pink-200">SEND REPORT</button></div>}{message && !reportOpen && <p className="mt-6 text-sm text-teal-200">{message}</p>}</div></div>}</ProfileShell>;
}

function ProfileShell({ title, children }: { title: string; children: ReactNode }) {
  return <div className="min-h-screen bg-black text-white"><ArcadeAtmosphere /><div className="relative z-10 mx-auto max-w-7xl px-5 py-8"><a href="/" className="mb-10 inline-flex items-center gap-2 text-[10px] font-press-start text-zinc-500 hover:text-teal-300"><ArrowLeft size={14} /> BACK TO 8PLUSMUSIC</a><div className="mb-10 text-center"><p className="font-press-start text-xs text-pink-400">8PLUSMUSIC</p><h1 className="mt-4 font-press-start text-2xl leading-relaxed text-white sm:text-4xl">{title}</h1></div>{children}</div></div>;
}
