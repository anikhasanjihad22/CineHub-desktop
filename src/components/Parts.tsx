import {useEffect, useRef, useState, type ReactNode} from 'react';
import {NavLink, useLocation, useNavigate} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {useAuth} from '../store/auth';
import {removeLocalAvatar, setLocalAvatarFromFile, useLocalAvatar} from '../lib/avatar';
import type {Post, Provider} from '../provider/types';
import {IconSearch, IconSettings} from './Icons';
import {useSettings} from '../lib/settings';

const ProfileMenu = () => {
  const {session} = useAuth();
  const nav = useNavigate();
  const uid = session?.user.id;
  const local = useLocalAvatar(uid);
  const meta = (session?.user.user_metadata ?? {}) as Record<string, string | undefined>;
  const name = meta.display_name || meta.full_name || meta.name || session?.user.email || '?';
  const pic = local || meta.avatar_url || meta.picture || null;
  const [open, setOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('mousedown', away);
    return () => window.removeEventListener('mousedown', away);
  }, []);
  const onFile = async (f?: File) => {
    if (!f || !uid) return;
    try { await setLocalAvatarFromFile(uid, f); } catch { alert('Could not use that image.'); }
    setOpen(false);
  };
  return (
    <div className="pmenu" ref={box}>
      <button className="avatar press" onClick={() => setOpen(o => !o)} title="Profile">
        {pic ? <img src={pic} alt="" /> : <span>{name.trim().charAt(0).toUpperCase()}</span>}
      </button>
      {open && (
        <div className="pmenu-pop">
          <div className="pmenu-head">
            <div className="avatar big">{pic ? <img src={pic} alt="" /> : <span>{name.trim().charAt(0).toUpperCase()}</span>}</div>
            <div className="pmenu-name">{name}</div>
            <div className="muted pmenu-mail">{session?.user.email}</div>
          </div>
          <button onClick={() => file.current?.click()}>Change photo <small>saved on this PC</small></button>
          {local && uid && <button onClick={() => { removeLocalAvatar(uid); setOpen(false); }}>Remove photo</button>}
          <button onClick={() => { setOpen(false); nav('/settings'); }}>Settings</button>
          <button className="danger" onClick={() => { if (confirm('Sign out?')) void supabase.auth.signOut(); }}>Sign out</button>
          <input ref={file} type="file" accept="image/*" hidden onChange={e => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      )}
    </div>
  );
};

/** Netflix-style top navigation: transparent over the hero, solid once you scroll. */
export const Sidebar = () => {
  const st = useSettings();
  const [solid, setSolid] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    const main = document.querySelector('.main');
    if (!main) return;
    const on = () => setSolid(main.scrollTop > 24);
    on();
    main.addEventListener('scroll', on, {passive: true});
    return () => main.removeEventListener('scroll', on);
  }, [loc.pathname]);
  const items: Array<[string, string]> = [['/', 'Home'], ['/search', 'Search'], ['/live', 'Live TV'], ['/library', 'My List']];
  if (!st.hideDownloads) items.push(['/downloads', 'Downloads']);
  return (
    <nav className={`sidebar${solid ? ' solid' : ''}`}>
      <div className="wordmark nav">CINE<b>HUB</b></div>
      <div className="navlinks">
        {items.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({isActive}) => `navlink${isActive ? ' active' : ''}`}>{label}</NavLink>
        ))}
      </div>
      <div className="spacer" />
      <NavLink to="/search" className="navicon press" title="Search"><IconSearch /></NavLink>
      <NavLink to="/settings" className="navicon press" title="Settings"><IconSettings /></NavLink>
      <ProfileMenu />
    </nav>
  );
};

export const PosterCard = ({post, onOpen}: {post: Post; onOpen: (p: Post) => void}) => (
  <button className="poster" onClick={() => onOpen(post)} title={post.title}>
    <div className="img" style={post.image ? {backgroundImage: `url("${post.image}")`} : undefined} />
    <div className="cap">{post.title}</div>
  </button>
);

export const PosterRow = ({title, posts, onOpen}: {title: string; posts: Post[] | null; onOpen: (p: Post) => void}) => (
  <section className="row">
    <div className="row-head"><h2 className="title-l">{title}</h2></div>
    <HScroll>
      {posts
        ? posts.map((p, i) => <PosterCard key={`${p.link}${i}`} post={p} onOpen={onOpen} />)
        : Array.from({length: 9}, (_, i) => (
            <div className="poster" key={i}><div className="img skel" /><div className="cap skel" style={{height: 14, borderRadius: 6, marginTop: 10}} /></div>
          ))}
    </HScroll>
  </section>
);

/** Horizontal scroller: the mouse wheel scrolls sideways, like a trackpad swipe. */
export const HScroll = ({children}: {children: ReactNode}) => {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      className="scroller"
      ref={ref}
      onWheel={e => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && ref.current) ref.current.scrollLeft += e.deltaY;
      }}>
      {children}
    </div>
  );
};

export const ServerRow = ({providers, active, onSelect}: {providers: Provider[]; active: Provider | null; onSelect: (p: Provider) => void}) => (
  <section className="row">
    <div className="row-head"><h2 className="title-l">Servers</h2></div>
    <HScroll>
      {providers.map(p => (
        <button key={p.key} className={`server press${active?.key === p.key ? ' on' : ''}`} onClick={() => onSelect(p)} title={p.name}>
          <div className="logo" style={p.logo ? {backgroundImage: `url("${p.logo}")`} : undefined}>
            {p.logo ? null : p.name.trim().charAt(0).toUpperCase()}
          </div>
          <div className="name">{p.name}</div>
        </button>
      ))}
    </HScroll>
  </section>
);

export const Message = ({title, text, action}: {title: string; text?: string; action?: ReactNode}) => (
  <div className="center">
    <h2 className="title-l">{title}</h2>
    {text && <p className="muted" style={{maxWidth: 460, margin: 0}}>{text}</p>}
    {action}
  </div>
);
