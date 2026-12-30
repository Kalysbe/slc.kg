/**
 * Styles of article texts beyond the theme's own: list markers (Tailwind's reset, loaded by every page, takes
 * them away), text styles and blocks of the visual editor (src/cms/articleBlocks.ts).
 */
const CSS = `
.btArticleContent .bt_bb_wrapper ul{list-style:disc;padding-left:.6em}
.btArticleContent .bt_bb_wrapper ol{list-style:decimal;padding-left:1em}
.btArticleContent .bt_bb_wrapper ul ul{list-style:circle}
.btArticleContent .bt_bb_wrapper li::marker{color:#ca9e67;font-weight:700}

.btArticleContent p.slc-lead{margin:0 0 .8em;font-size:1.2em;font-weight:600;line-height:1.4}
.btArticleContent p.slc-note{color:#6b6760;font-size:.82em;line-height:1.45}
.btArticleContent p.slc-callout{margin:1em 0;padding:.9em 1.1em;border-left:4px solid #ca9e67;background:#f8f1e7}
.btArticleContent p.slc-callout:has(+p.slc-callout){margin-bottom:0;padding-bottom:.3em}
.btArticleContent p.slc-callout+p.slc-callout{margin-top:0;padding-top:.3em}
.btArticleContent .slc-big{color:#8a6430;font-size:2em;font-weight:700;line-height:1.15}
.btArticleContent .slc-blue{color:#022068}
.btArticleContent .slc-gold{color:#8a6430}
.btArticleContent .slc-gray{color:#6b6760}

.btArticleContent .slc-table{margin:1.2em 0;overflow-x:auto;border:1px solid #e3ddd3;border-radius:16px;background:#fff}
.btArticleContent .slc-table table{width:100%;margin:0;border:0;border-collapse:collapse;font-size:.95em;line-height:1.35}
@media(max-width:600px){.btArticleContent .slc-table table{font-size:.86em}}
.btArticleContent .slc-table :is(th,td){padding:.8em .9em;border:0;border-bottom:1px solid #e9e4db;background:none;color:inherit;font-weight:400;text-align:left;vertical-align:middle}
.btArticleContent .slc-table tr:last-child>*{border-bottom:0}
.btArticleContent .slc-table th[scope=col]{border-bottom:2px solid #ca9e67;background:#f8f1e7;font-weight:700}
.btArticleContent .slc-table p{margin:0}

.btArticleContent a.slc-related{display:block;margin:1.2em 0;padding:16px 18px;border-radius:14px;background:#f4f2ee;color:#181818;text-decoration:none}
.slc-related>span{display:block}
.slc-related .slc-related__label{margin-bottom:10px;color:#6b6760;font-size:14px;line-height:1.3}
.slc-related .slc-related__row{display:flex;align-items:center;gap:16px}
.slc-related img{flex:none;width:84px;height:62px;margin:0;border-radius:8px;object-fit:cover}
.slc-related__title{font-size:18px;font-weight:700;line-height:1.35}
.slc-related:hover .slc-related__title{color:#8a6430}

.slc-gallery{margin:1.2em 0}
.slc-gallery__stage{position:relative;overflow:hidden;height:min(62vw,440px);background:#1b1b1b;touch-action:pan-y}
.slc-gallery__stage img{display:block;margin:0;max-width:none}
.slc-gallery__blur{position:absolute;inset:-40px;width:calc(100% + 80px);height:calc(100% + 80px);object-fit:cover;filter:blur(24px) brightness(.75)}
.slc-gallery__photo{position:relative;width:100%;height:100%;object-fit:contain}
.slc-gallery button{padding:0;border:0;cursor:pointer;font:inherit}
.slc-gallery button:focus-visible,.slc-video button:focus-visible,.slc-button:focus-visible{outline:3px solid #ca9e67;outline-offset:2px}
.slc-gallery__arrow,.slc-gallery__zoom{position:absolute;display:flex;align-items:center;justify-content:center;border-radius:50%}
.slc-gallery__arrow{top:50%;width:44px;height:44px;margin-top:-22px;background:#fff;color:#181818;box-shadow:0 1px 6px rgba(0,0,0,.25)}
.slc-gallery__arrow--prev{left:14px}
.slc-gallery__arrow--next{right:14px}
.slc-gallery__zoom{top:12px;right:12px;width:38px;height:38px;background:rgba(20,20,20,.72);color:#fff}
.slc-gallery__count{position:absolute;left:14px;bottom:14px;padding:5px 11px;border-radius:14px;background:rgba(20,20,20,.72);color:#fff;font-size:14px;font-weight:700;line-height:1.2}
.slc-gallery__thumbs{display:flex;gap:8px;margin-top:8px;padding:4px;overflow-x:auto}
.slc-gallery__thumbs button{flex:none;width:86px;height:58px;overflow:hidden;border-radius:8px;opacity:.6;transition:opacity .2s}
.slc-gallery__thumbs button:hover,.slc-gallery__thumbs button[aria-current=true]{opacity:1}
.slc-gallery__thumbs button[aria-current=true]{outline:3px solid #ca9e67;outline-offset:1px}
.slc-gallery__thumbs img{display:block;width:100%;height:100%;margin:0;object-fit:cover}
.slc-gallery dialog{width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#111}
.slc-gallery dialog .slc-gallery__stage{width:100%;height:100%}

.slc-action{margin:1.2em 0}
.btArticleContent a.slc-button{display:inline-block;padding:13px 26px;border:2px solid #ca9e67;border-radius:30px;background:#ca9e67;color:#022068;font-size:16px;font-weight:700;line-height:1.25;text-align:center;text-decoration:none;transition:background .2s,color .2s}
.btArticleContent a.slc-button:hover{border-color:#022068;background:#022068;color:#fff}
.btArticleContent a.slc-button--outline{background:none}

.slc-files{display:grid;gap:10px;margin:1.2em 0}
.slc-file{display:flex;align-items:center;gap:14px;padding:12px 14px;border:1px solid #e3ddd3;border-radius:14px;background:#fff}
.slc-file__icon{flex:none;display:flex;align-items:center;justify-content:center;width:48px;height:54px;border-radius:6px 14px 6px 6px;color:#fff;font-size:13px;font-weight:700}
.slc-file__name{flex:1;min-width:0;font-size:17px;line-height:1.35;overflow-wrap:anywhere}
.btArticleContent .slc-file__name a{color:#181818;font-weight:600;text-decoration:none}
.btArticleContent .slc-file__name a:hover{color:#8a6430}
.slc-file__name small{display:block;margin-top:2px;color:#6b6760;font-size:14px}
.btArticleContent .slc-file a.slc-button{flex:none;padding:8px 16px;font-size:14px}
@media(max-width:600px){.slc-file{flex-wrap:wrap}.slc-file__name{flex-basis:calc(100% - 70px)}.btArticleContent .slc-file a.slc-button{flex:1}}

.slc-video{position:relative;margin:1.2em 0;aspect-ratio:16/9;overflow:hidden;border-radius:14px;background:#022068}
.slc-video iframe,.slc-video button{position:absolute;inset:0;width:100%;height:100%;border:0}
.slc-video button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:20px;background:none;color:#fff;cursor:pointer;font:700 18px/1.35 inherit;font-size:18px;font-weight:700}

.slc-figures{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:1.2em 0}
.slc-figures>div{padding:18px 16px;border-top:3px solid #ca9e67;background:#f8f1e7}
.slc-figures b{display:block;color:#022068;font-size:32px;font-weight:700;line-height:1.15}
.slc-figures span{display:block;margin-top:6px;font-size:15px;line-height:1.35}

.slc-chart{margin:1.2em 0;padding:20px;border:1px solid #e3ddd3;border-radius:16px;background:#fff;color:#181818;font-size:15px;line-height:1.35}
.slc-chart figcaption strong{display:block;font-size:20px;line-height:1.3}
.slc-chart figcaption span,.btArticleContent .slc-chart__source{display:block;margin:4px 0 0;color:#6b6760;font-size:14px;line-height:1.4}
.btArticleContent .slc-chart__source{margin-top:16px}
.slc-chart__legend{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:12px}
.slc-chart__legend i{display:inline-block;width:12px;height:12px;margin-right:7px;border-radius:3px}
.slc-chart b{font-weight:700;white-space:nowrap}
.slc-chart small{display:block;color:#6b6760;font-size:13px;font-weight:400}
.slc-chart__bars{display:grid;gap:16px;margin-top:18px}
.slc-chart__row{display:grid;grid-template-columns:minmax(0,38%) 1fr;align-items:center;gap:14px}
.slc-chart__label{font-weight:600;overflow-wrap:anywhere}
.slc-chart__tracks{display:grid;gap:3px;border-left:1px solid #b9b3a8}
.slc-chart__track{display:flex;align-items:center;gap:9px}
.slc-chart__track i{flex:none;min-width:2px;height:22px;border-radius:0 4px 4px 0}
.slc-chart__scroll{margin-top:20px;overflow-x:auto}
.slc-chart__columns{display:flex}
.slc-chart__column{flex:1;min-width:0;padding:0 5px;text-align:center}
.slc-chart__stand{display:flex;align-items:flex-end;justify-content:center;gap:3px;height:220px;margin:0 -5px;padding:0 5px;border-bottom:1px solid #b9b3a8}
.slc-chart__stand span{flex:0 1 46px;min-width:0;display:flex;flex-direction:column;align-items:center}
.slc-chart__stand b{margin-bottom:5px;font-size:14px}
.slc-chart__stand i{width:100%;max-width:46px;min-height:2px;border-radius:4px 4px 0 0}
.slc-chart__column .slc-chart__label,.slc-chart__axis .slc-chart__label{display:block;padding:8px 4px 0;font-size:14px;text-align:center}
.slc-chart__plot{position:relative;height:200px;margin:30px 0 28px}
.slc-chart__plot svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.slc-chart__point{position:absolute;width:0;height:0}
.slc-chart__point::before{content:"";position:absolute;left:-6px;top:-6px;width:12px;height:12px;border:2px solid #fff;border-radius:50%;background:currentColor;box-sizing:border-box}
.slc-chart__point b{position:absolute;bottom:9px;left:0;transform:translateX(-50%);color:#181818;font-size:14px}
.slc-chart__point--below b{top:9px;bottom:auto}
.slc-chart__axis{display:flex;border-top:1px solid #b9b3a8}
.slc-chart__axis>span{flex:1;min-width:0}
@media(max-width:600px){.slc-chart{padding:16px 14px}.slc-chart__row{grid-template-columns:1fr;gap:5px}}
`;

export const ArticleStyles = () => (
  <style href="slc-article" precedence="default">
    {CSS}
  </style>
);
