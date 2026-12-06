import React, { useMemo, useState } from 'react';
import { ArrowRight, Building2, Film, Sparkles, Users, X } from 'lucide-react';
import type { Language, OrgChartConfig, OrgChartNode, OrgChartSlotConfig } from '../types';

interface OrgChartSectionProps {
  orgChart?: OrgChartConfig | null;
  lang: Language;
  darkSurface?: boolean;
}

export const DEFAULT_ORG_CHART: OrgChartConfig = {
  enabled: true,
  title_en: 'Organizational Structure',
  title_rw: 'Imiterere y’Ubuyobozi bw’Ikigo',
  subtitle_en: 'Clear leadership and specialized creative production departments serving Tyazo City & Rwanda.',
  subtitle_rw: 'Ubuyobozi bufututse n’amashami y’umwuga akorera i Tyazo mu Rwanda.',
  nodes: [
    {
      id: 'org_board',
      title_en: 'BOARD DIRECTORS',
      title_rw: 'INAMA Y’UBUTEGETSI',
      subtitle_en: 'Strategic Governance & Oversight',
      subtitle_rw: 'Icyerekezo n’Ubugenzuzi',
      node_type: 'executive',
      parent_id: null,
      sort_order: 1,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_ceo',
      title_en: 'MANAGING DIRECTOR / CEO',
      title_rw: 'UMUYOBOZI MUKURU / CEO',
      subtitle_en: 'Executive Vision & Partnerships',
      subtitle_rw: 'Icyerekezo n’Ubufatanye',
      node_type: 'executive',
      parent_id: 'org_board',
      sort_order: 2,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_gm',
      title_en: 'GENERAL MANAGER',
      title_rw: 'UMUYOBOZI W’IBIKORWA',
      subtitle_en: 'Daily Studio & Production Operations',
      subtitle_rw: 'Imikorere ya Buri Munsi',
      node_type: 'executive',
      parent_id: 'org_ceo',
      sort_order: 3,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_hr',
      title_en: 'HUMAN RESOURCE MANAGER (HR)',
      title_rw: 'USHINZWE ABAKOZI (HR)',
      subtitle_en: 'Talent, Scheduling & Quality Assurance',
      subtitle_rw: 'Abakozi, Gahunda & Ireme',
      node_type: 'executive',
      parent_id: 'org_gm',
      sort_order: 4,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_dept_design',
      title_en: 'DESIGNING DEPARTMENT',
      title_rw: 'ISHAMI RY’IBISHUSHANYO',
      subtitle_en: 'Brand Identity & Large-Format Print',
      subtitle_rw: 'Ibishushanyo & Icapwa',
      node_type: 'department',
      parent_id: 'org_hr',
      sort_order: 5,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_dept_cinema',
      title_en: 'CINEMATOGRAPHY DEPARTMENT',
      title_rw: 'ISHAMI RYA SINEMA N’AMAFOTO',
      subtitle_en: 'Studio Shoots, Video & Retouching',
      subtitle_rw: 'Studio, Video & Gutunganya Amafoto',
      node_type: 'department',
      parent_id: 'org_hr',
      sort_order: 6,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_dept_service',
      title_en: 'SERVICE DEPARTMENT',
      title_rw: 'ISHAMI RYA SERIVISI N’ABAKILIYA',
      subtitle_en: 'Front Desk, QA & Customer Delivery',
      subtitle_rw: 'Kwakira Abakiliya & Gutanga Imirimo',
      node_type: 'department',
      parent_id: 'org_hr',
      sort_order: 7,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_role_designers',
      title_en: 'GRAPHIC DESIGNERS',
      title_rw: 'ABASHUSHANYI',
      node_type: 'role',
      parent_id: 'org_dept_design',
      sort_order: 8,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_role_operators',
      title_en: 'MACHINE OPERATORS',
      title_rw: 'ABAKORESHA IMASHINI',
      node_type: 'role',
      parent_id: 'org_dept_design',
      sort_order: 9,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_role_videographers',
      title_en: 'VIDEOGRAPHERS',
      title_rw: 'ABAFATA AMASHUSHO',
      node_type: 'role',
      parent_id: 'org_dept_cinema',
      sort_order: 10,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_role_photographers',
      title_en: 'PHOTOGRAPHERS',
      title_rw: 'ABAFOTOZI',
      node_type: 'role',
      parent_id: 'org_dept_cinema',
      sort_order: 11,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_role_receptionist',
      title_en: 'RECEPTIONIST',
      title_rw: 'UWAKIRA ABAKILIYA',
      node_type: 'role',
      parent_id: 'org_dept_service',
      sort_order: 12,
      style_variant: 'emerald',
      is_visible: true,
    },
    {
      id: 'org_role_supervisor',
      title_en: 'SUPERVISOR',
      title_rw: 'UMUGENZUZI',
      node_type: 'role',
      parent_id: 'org_dept_service',
      sort_order: 13,
      style_variant: 'emerald',
      is_visible: true,
    },
  ],
};

function getNodeColors(node: OrgChartNode): string {
  switch (node.style_variant) {
    case 'forest':
      return 'bg-[#12733A] border-[#1A944C] text-white shadow-[#0E5D2D]/30';
    case 'gold':
      return 'bg-[#D97706] border-[#F59E0B] text-[#0A0C0B] shadow-amber-900/20';
    case 'slate':
      return 'bg-[#1E293B] border-[#475569] text-white shadow-black/30';
    default:
      // Faithful bright-green pill/box feel from Organization_Structure_Reference.png tuned for sharp contrast
      return 'bg-[#5CFF8D] border-[#26C45B] text-[#051B0B] shadow-emerald-950/25';
  }
}

export const OrgChartSection: React.FC<OrgChartSectionProps> = ({
  orgChart,
  lang,
  darkSurface = false,
}) => {
  const [selectedNode, setSelectedNode] = useState<OrgChartNode | null>(null);

  const cfg = orgChart && orgChart.nodes && orgChart.nodes.length > 0 ? orgChart : DEFAULT_ORG_CHART;

  const visibleNodes = useMemo(
    () =>
      cfg.nodes
        .filter((n) => n.is_visible !== false)
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
    [cfg.nodes]
  );

  // Build levels cleanly from parent_id tree
  const childrenByParent = useMemo(() => {
    const map = new Map<string, OrgChartNode[]>();
    for (const n of visibleNodes) {
      const pid = n.parent_id || '__root__';
      const arr = map.get(pid) || [];
      arr.push(n);
      map.set(pid, arr);
    }
    return map;
  }, [visibleNodes]);

  const roots = childrenByParent.get('__root__') || [];
  const nodeMap = useMemo(() => new Map(visibleNodes.map((n) => [n.id, n])), [visibleNodes]);

  if (cfg.enabled === false || visibleNodes.length === 0) return null;

  // Separate top executive vertical spine vs branched departments/roles for clean visual fidelity matching the reference diagram
  const renderBranch = (node: OrgChartNode, depth = 0): React.ReactNode => {
    const kids = childrenByParent.get(node.id) || [];
    const title = lang === 'rw' && node.title_rw ? node.title_rw : node.title_en;
    const isSingleChildSpine = kids.length === 1 && node.node_type === 'executive';

    return (
      <div key={node.id} className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => setSelectedNode(node)}
          className={`group relative rounded-xl border-2 px-5 py-2.5 text-center font-display font-extrabold tracking-wide transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg cursor-pointer ${
            node.node_type === 'executive'
              ? 'min-w-[230px] sm:min-w-[290px] max-w-xl text-xs sm:text-sm'
              : node.node_type === 'department'
              ? 'min-w-[190px] text-xs sm:text-[13px]'
              : 'min-w-[125px] px-3.5 py-2 text-[11px] sm:text-xs'
          } ${getNodeColors(node)}`}
        >
          <div>{title}</div>
          {(node.subtitle_en || node.subtitle_rw) && (
            <div className="mt-0.5 font-sans text-[10px] font-semibold opacity-75">
              {lang === 'rw' && node.subtitle_rw ? node.subtitle_rw : node.subtitle_en}
            </div>
          )}
        </button>

        {kids.length > 0 && (
          <>
            {/* Vertical connector line down */}
            <div className={`w-0.5 ${isSingleChildSpine ? 'h-4' : 'h-6'} bg-emerald-500/60`} />

            {isSingleChildSpine ? (
              renderBranch(kids[0], depth + 1)
            ) : (
              <div className="relative w-full">
                {/* Horizontal connector bar across multiple children on desktop */}
                {kids.length > 1 && (
                  <div className="hidden md:block mx-auto h-0.5 bg-emerald-500/60" style={{ width: '78%' }} />
                )}
                <div
                  className={`flex flex-col md:flex-row items-center md:items-start justify-center gap-4 md:gap-6 ${
                    kids.length > 1 ? 'md:pt-0' : ''
                  }`}
                >
                  {kids.map((child) => (
                    <div key={child.id} className="flex flex-col items-center">
                      <div className="hidden md:block h-4 w-0.5 bg-emerald-500/60" />
                      {renderBranch(child, depth + 1)}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <section
      id="org-structure"
      className={`rounded-3xl border p-6 sm:p-8 ${
        darkSurface
          ? 'border-white/10 bg-[#0D110F] text-white'
          : 'border-emerald-900/15 bg-gradient-to-b from-white to-[#F2FBF5] text-[#111315] shadow-sm'
      }`}
    >
      <div className="mx-auto max-w-3xl text-center mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E5D2D]/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#0E5D2D]">
          <Building2 className="h-3.5 w-3.5" />
          {lang === 'rw' ? 'Imiterere y’Ikigo' : 'Company Governance & Teams'}
        </span>
        <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight">
          {lang === 'rw' ? cfg.title_rw : cfg.title_en}
        </h2>
        {(cfg.subtitle_en || cfg.subtitle_rw) && (
          <p className={`mt-1.5 text-sm ${darkSurface ? 'text-stone-400' : 'text-stone-600'}`}>
            {lang === 'rw' ? cfg.subtitle_rw : cfg.subtitle_en}
          </p>
        )}
        <p className="mt-1 text-[11px] text-emerald-700/75 font-medium">
          {lang === 'rw'
            ? 'Kanda ku gice icyo ari cyo cyose kugira ngo ubone ibisobanuro'
            : 'Click any leadership box or role to inspect department scope'}
        </p>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="min-w-[280px] flex flex-col items-center gap-5">
          {roots.map((root) => renderBranch(root, 0))}
        </div>
      </div>

      {/* Interactive Node Detail Modal */}
      {selectedNode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setSelectedNode(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-emerald-500/30 bg-[#0F1713] p-5 text-white shadow-2xl space-y-3"
          >
            <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5CFF8D] text-[#051B0B]">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                    {selectedNode.node_type}
                  </span>
                  <h3 className="font-display text-base font-bold">
                    {lang === 'rw' && selectedNode.title_rw ? selectedNode.title_rw : selectedNode.title_en}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="rounded-lg p-1 text-stone-400 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedNode.parent_id && nodeMap.get(selectedNode.parent_id) && (
              <p className="text-xs text-stone-400">
                {lang === 'rw' ? 'Ishami Rikuriye:' : 'Reports to:'}{' '}
                <strong className="text-emerald-300">
                  {lang === 'rw'
                    ? nodeMap.get(selectedNode.parent_id)!.title_rw
                    : nodeMap.get(selectedNode.parent_id)!.title_en}
                </strong>
              </p>
            )}

            {(selectedNode.subtitle_en || selectedNode.subtitle_rw) && (
              <p className="text-sm text-stone-200">
                {lang === 'rw' && selectedNode.subtitle_rw ? selectedNode.subtitle_rw : selectedNode.subtitle_en}
              </p>
            )}

            {(selectedNode.description_en || selectedNode.description_rw) && (
              <p className="text-xs text-stone-300 leading-relaxed">
                {lang === 'rw' && selectedNode.description_rw
                  ? selectedNode.description_rw
                  : selectedNode.description_en}
              </p>
            )}

            {(childrenByParent.get(selectedNode.id) || []).length > 0 && (
              <div className="border-t border-white/10 pt-2.5">
                <p className="text-[11px] font-semibold uppercase text-stone-400 mb-1.5">
                  {lang === 'rw' ? 'Amashami / Imyanya Iyoborwa:' : 'Direct Units / Roles:'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(childrenByParent.get(selectedNode.id) || []).map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => setSelectedNode(k)}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      {lang === 'rw' && k.title_rw ? k.title_rw : k.title_en}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

function isVideoMedia(url?: string, mime?: string): boolean {
  if (!url) return false;
  if (mime && mime.toLowerCase().startsWith('video/')) return true;
  return /\.(mp4|webm|ogg)(\?|#|$)/i.test(url);
}

export const OrgChartSlotRenderer: React.FC<{
  slot?: OrgChartSlotConfig | null;
  orgChart?: OrgChartConfig | null;
  lang: Language;
  darkSurface?: boolean;
  noOuterMargin?: boolean;
  onCtaAction?: (target: string) => void;
}> = ({ slot, orgChart, lang, darkSurface = false, noOuterMargin = false, onCtaAction }) => {
  if (slot?.mode === 'hidden') return null;

  const wrapperCls = noOuterMargin ? '' : 'mt-8 mb-6 lg:mt-14 lg:mb-10';

  if (!slot || slot.mode === 'org_chart') {
    return (
      <div className={wrapperCls}>
        <OrgChartSection orgChart={orgChart} lang={lang} darkSurface={darkSurface} />
      </div>
    );
  }

  const theme = slot.accent_theme || (darkSurface ? 'dark' : 'light');
  const isDarkCard = theme === 'dark' || theme === 'forest' || theme === 'emerald';
  const cardThemeCls =
    theme === 'forest'
      ? 'border-[#22C55E]/35 bg-gradient-to-br from-[#07291E] via-[#041A13] to-[#02120D] text-white shadow-xl'
      : theme === 'emerald'
      ? 'border-emerald-400/40 bg-gradient-to-br from-[#0E5D2D] to-[#07331A] text-white shadow-xl'
      : theme === 'dark'
      ? 'border-white/15 bg-[#0A100E] text-white shadow-xl'
      : theme === 'cream'
      ? 'border-amber-900/15 bg-[#FAF6EE] text-[#111315] shadow-sm'
      : 'border-emerald-900/15 bg-gradient-to-b from-white to-[#F2FBF5] text-[#0D1E17] shadow-sm';

  const eyebrow = lang === 'rw' ? slot.eyebrow_rw || slot.eyebrow_en : slot.eyebrow_en;
  const title = lang === 'rw' ? slot.title_rw || slot.title_en : slot.title_en;
  const subtitle = lang === 'rw' ? slot.subtitle_rw || slot.subtitle_en : slot.subtitle_en;
  const body = lang === 'rw' ? slot.body_rw || slot.body_en : slot.body_en;
  const ctaLabel = lang === 'rw' ? slot.cta_label_rw || slot.cta_label_en : slot.cta_label_en;
  const highlights = (slot.highlights || []).filter((h) => h.value || h.label_en || h.label_rw);
  const galleryUrls = [
    ...(slot.mode === 'gallery' && slot.media_url ? [slot.media_url] : []),
    ...(slot.gallery_urls || []),
  ].filter(Boolean);

  const isAnimated = slot.mode === 'motion_graphics' || slot.mode === 'animated_banner';
  const mediaIsVideo = slot.mode === 'promo_video' || isVideoMedia(slot.media_url, slot.media_mime);

  return (
    <div className={wrapperCls}>
      <section
        id="studio-showcase"
        className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 lg:p-10 transition-colors ${cardThemeCls}`}
      >
        {isAnimated && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl animate-pulse motion-reduce:animate-none"
          />
        )}

        <div className="relative space-y-6">
          <div
            className={`grid grid-cols-1 gap-8 ${
              slot.media_url && slot.mode !== 'gallery' && slot.mode !== 'animated_banner'
                ? 'lg:grid-cols-12 lg:items-center'
                : ''
            }`}
          >
            {/* Copy & Actions */}
            <div
              className={`space-y-3 ${
                slot.media_url && slot.mode !== 'gallery' && slot.mode !== 'animated_banner'
                  ? 'lg:col-span-6'
                  : 'max-w-3xl'
              } ${slot.mode === 'animated_banner' ? 'mx-auto text-center max-w-3xl' : ''}`}
            >
              {eyebrow && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-semibold uppercase tracking-widest ${
                    isDarkCard
                      ? 'bg-[#22C55E]/20 text-[#5CFF8D]'
                      : 'bg-[#0E5D2D]/12 text-[#0E5D2D]'
                  }`}
                >
                  {isAnimated ? (
                    <Sparkles className="h-3.5 w-3.5 animate-pulse motion-reduce:animate-none" />
                  ) : slot.mode === 'promo_video' ? (
                    <Film className="h-3.5 w-3.5" />
                  ) : (
                    <Building2 className="h-3.5 w-3.5" />
                  )}
                  {eyebrow}
                </span>
              )}

              {title && (
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                  {title}
                </h2>
              )}

              {subtitle && (
                <p
                  className={`text-sm sm:text-base font-medium ${
                    isDarkCard ? 'text-emerald-300' : 'text-[#0E5D2D]'
                  }`}
                >
                  {subtitle}
                </p>
              )}

              {body && (
                <p
                  className={`whitespace-pre-wrap text-sm leading-relaxed ${
                    isDarkCard ? 'text-stone-200' : 'text-stone-700'
                  }`}
                >
                  {body}
                </p>
              )}

              {ctaLabel && slot.cta_target && onCtaAction && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onCtaAction(slot.cta_target!)}
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-transform hover:-translate-y-0.5 cursor-pointer ${
                      isDarkCard
                        ? 'bg-[#5CFF8D] text-[#051B0B] hover:bg-[#7aff9f]'
                        : 'bg-[#0E5D2D] text-white hover:bg-[#14743A]'
                    }`}
                  >
                    {ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Media Column (Video, Motion Graphics, Promo/Info Image) */}
            {slot.media_url && slot.mode !== 'gallery' && (
              <div
                className={
                  slot.mode === 'animated_banner'
                    ? 'mx-auto w-full max-w-4xl'
                    : 'lg:col-span-6'
                }
              >
                <div
                  className={`overflow-hidden rounded-2xl border ${
                    isDarkCard ? 'border-white/15 bg-black/40' : 'border-emerald-900/15 bg-black/5'
                  } ${
                    isAnimated
                      ? 'ring-2 ring-[#22C55E]/40 shadow-[0_12px_40px_rgba(34,197,94,0.2)]'
                      : 'shadow-md'
                  }`}
                >
                  {mediaIsVideo ? (
                    <video
                      src={slot.media_url}
                      poster={slot.poster_url || undefined}
                      controls={slot.mode === 'promo_video' ? slot.show_controls !== false : Boolean(slot.show_controls)}
                      autoPlay={slot.mode === 'promo_video' ? Boolean(slot.autoplay_video) : true}
                      muted={slot.muted_video !== false || Boolean(slot.autoplay_video) || isAnimated}
                      loop={slot.loop_video !== false}
                      playsInline
                      preload="metadata"
                      className="w-full max-h-[420px] object-cover bg-black"
                    />
                  ) : (
                    <img
                      src={slot.media_url}
                      alt={title || 'Studio visual showcase'}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[420px] object-cover"
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Gallery Grid */}
          {slot.mode === 'gallery' && galleryUrls.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {galleryUrls.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className={`overflow-hidden rounded-2xl border ${
                    isDarkCard ? 'border-white/15 bg-black/30' : 'border-emerald-900/15 bg-stone-100'
                  }`}
                >
                  {isVideoMedia(url) ? (
                    <video
                      src={url}
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      className="h-56 w-full object-cover"
                    />
                  ) : (
                    <img
                      src={url}
                      alt={`${title || 'Studio gallery'} ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-56 w-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Achievements / Highlights Row */}
          {highlights.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-2">
              {highlights.map((h, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl border px-4 py-3.5 ${
                    isDarkCard
                      ? 'border-white/12 bg-white/[0.04]'
                      : 'border-emerald-900/10 bg-white/80'
                  }`}
                >
                  <div
                    className={`font-mono text-xl sm:text-2xl font-bold tabular-nums ${
                      isDarkCard ? 'text-[#5CFF8D]' : 'text-[#0E5D2D]'
                    }`}
                  >
                    {h.value}
                  </div>
                  <div
                    className={`mt-1 text-xs font-medium ${
                      isDarkCard ? 'text-stone-300' : 'text-stone-600'
                    }`}
                  >
                    {lang === 'rw' ? h.label_rw || h.label_en : h.label_en}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
