import { publicAssetUrl } from '../lib/assetUrl';
import { useEffect, useId, useMemo, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, Image as ImageIcon, ImagePlus, Layers3, LoaderCircle, Search, Upload, X } from 'lucide-react';
import type { Asset, Scene } from '../types';
import { useI18n } from '../lib/i18n';
import './EditorMediaLibrary.css';

export interface EditorMediaLibraryProps {
  assets: Asset[];
  scenes: Scene[];
  selectedSceneId: string;
  onAssign: (assetId: string) => void;
  onUpload: () => void;
  onUploadFiles: (files: FileList) => void;
  onOpenCoach: () => void;
  onArrangePhotos: () => void;
  customPhotoCount: number;
  arrangingPhotos: boolean;
}

type MediaFilter = 'all' | 'used' | 'unused';
type AssetPointerDrag = { asset: Asset; sceneId: string; pointerId: number; startX: number; startY: number; dragging: boolean; button: HTMLButtonElement };
type AssetDragGhost = { asset: Asset; x: number; y: number; overPreview: boolean };

function isPreviewDropTarget(x: number, y: number) {
  return Boolean(document.elementFromPoint(x, y)?.closest('[data-editor-asset-drop="true"]'));
}

function SourceImage({ asset }: { asset: Asset }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);

  return failed || !asset.src
    ? <span className="eml-image-fallback"><ImageIcon size={26} strokeWidth={1.3} aria-hidden="true"/><span>{t('圖片無法顯示', 'Image unavailable')}</span></span>
    : <img src={publicAssetUrl(asset.src)} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)}/>;
}

export default function EditorMediaLibrary({ assets, scenes, selectedSceneId, onAssign, onUpload, onUploadFiles, onOpenCoach, onArrangePhotos, customPhotoCount, arrangingPhotos }: EditorMediaLibraryProps) {
  const { t } = useI18n();
  const searchId = useId();
  const dragHelpId = useId();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<MediaFilter>('all');
  const [draggingFiles, setDraggingFiles] = useState(false);
  const [assetDragGhost, setAssetDragGhost] = useState<AssetDragGhost | null>(null);
  const dragDepth = useRef(0);
  const assetPointerDrag = useRef<AssetPointerDrag | null>(null);
  const suppressedClick = useRef<string | null>(null);
  const latestAssignment = useRef({ onAssign, assets, scenes, selectedSceneId });
  latestAssignment.current = { onAssign, assets, scenes, selectedSceneId };
  const selectedScene = scenes.find(scene => scene.id === selectedSceneId);
  const selectedSceneIndex = scenes.findIndex(scene => scene.id === selectedSceneId);
  const assignedAsset = assets.find(asset => asset.id === selectedScene?.assetId);
  const usage = useMemo(() => {
    const counts = new Map<string, number>();
    scenes.forEach(scene => counts.set(scene.assetId, (counts.get(scene.assetId) || 0) + 1));
    return counts;
  }, [scenes]);
  const usedCount = assets.filter(asset => (usage.get(asset.id) || 0) > 0).length;
  const search = query.trim().toLocaleLowerCase();
  const visibleAssets = assets.filter(asset => {
    const used = (usage.get(asset.id) || 0) > 0;
    return asset.name.toLocaleLowerCase().includes(search) && (filter === 'all' || (filter === 'used' ? used : !used));
  });
  const filters: { value: MediaFilter; label: string; count: number }[] = [
    { value: 'all', label: t('全部', 'All'), count: assets.length },
    { value: 'used', label: t('已使用', 'Used'), count: usedCount },
    { value: 'unused', label: t('未使用', 'Unused'), count: assets.length - usedCount },
  ];

  useEffect(() => {
    function finishPointerDrag(suppressClick: boolean, updateGhost = true) {
      const drag = assetPointerDrag.current;
      if (!drag) return;
      assetPointerDrag.current = null;
      if (suppressClick) suppressedClick.current = drag.asset.id;
      if (drag.button.hasPointerCapture(drag.pointerId)) drag.button.releasePointerCapture(drag.pointerId);
      if (updateGhost) setAssetDragGhost(null);
    }

    function movePointer(event: PointerEvent) {
      const drag = assetPointerDrag.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      if (!drag.dragging && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 8) return;
      drag.dragging = true;
      event.preventDefault();
      setAssetDragGhost({ asset: drag.asset, x: event.clientX, y: event.clientY, overPreview: isPreviewDropTarget(event.clientX, event.clientY) });
    }

    function releasePointer(event: PointerEvent) {
      const drag = assetPointerDrag.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const latest = latestAssignment.current;
      const assign = drag.dragging && isPreviewDropTarget(event.clientX, event.clientY)
        && latest.selectedSceneId === drag.sceneId
        && latest.scenes.some(scene => scene.id === drag.sceneId)
        && latest.assets.some(asset => asset.id === drag.asset.id);
      if (drag.dragging) event.preventDefault();
      finishPointerDrag(drag.dragging);
      if (assign) latest.onAssign(drag.asset.id);
    }

    function cancelPointer(event: PointerEvent) {
      if (assetPointerDrag.current?.pointerId === event.pointerId) finishPointerDrag(true);
    }

    function cancelWithEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !assetPointerDrag.current) return;
      event.preventDefault();
      finishPointerDrag(true);
    }

    function cancelOnBlur() { finishPointerDrag(true); }

    window.addEventListener('pointermove', movePointer, { passive: false });
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', cancelPointer);
    window.addEventListener('keydown', cancelWithEscape);
    window.addEventListener('blur', cancelOnBlur);
    return () => {
      window.removeEventListener('pointermove', movePointer);
      window.removeEventListener('pointerup', releasePointer);
      window.removeEventListener('pointercancel', cancelPointer);
      window.removeEventListener('keydown', cancelWithEscape);
      window.removeEventListener('blur', cancelOnBlur);
      finishPointerDrag(false, false);
    };
  }, []);

  function beginAssetDrag(event: ReactPointerEvent<HTMLButtonElement>, asset: Asset) {
    if (!selectedScene || !event.isPrimary || event.button !== 0 || assetPointerDrag.current) return;
    suppressedClick.current = null;
    assetPointerDrag.current = { asset, sceneId: selectedScene.id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, dragging: false, button: event.currentTarget };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function hasFiles(event: DragEvent<HTMLElement>) {
    return Array.from(event.dataTransfer.types).includes('Files');
  }

  function handleDragEnter(event: DragEvent<HTMLElement>) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDraggingFiles(true);
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (!dragDepth.current) setDraggingFiles(false);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    dragDepth.current = 0;
    setDraggingFiles(false);
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer.files.length) onUploadFiles(event.dataTransfer.files);
  }

  return <aside
    className={`eml-library${draggingFiles ? ' eml-library--dropping' : ''}`}
    aria-label={t('影片素材庫', 'Film media library')}
    onDragEnter={handleDragEnter}
    onDragOver={handleDragOver}
    onDragLeave={handleDragLeave}
    onDrop={handleDrop}
  >
    <header className="eml-header">
      <div className="eml-heading"><div><span className="eml-kicker">{t('原始圖片', 'SOURCE IMAGES')}</span><h2>{t('素材庫', 'Media library')}<span>{assets.length}</span></h2></div><ImageIcon size={21} strokeWidth={1.4} aria-hidden="true"/></div>
      <button type="button" className="eml-upload" onClick={onUpload}><Upload size={17} aria-hidden="true"/>{t('上傳圖片', 'Upload images')}</button>
      <p className="eml-drop-hint">{t('也可以把圖片拖到這裡', 'Or drop images here')}</p>
      <div className="eml-arrange"><button type="button" disabled={!customPhotoCount || !scenes.length || arrangingPhotos} onClick={onArrangePhotos}>{arrangingPhotos ? <LoaderCircle size={16} className="spin" aria-hidden="true"/> : <Layers3 size={16} aria-hidden="true"/>}{t('使用自己的照片排列分鏡', 'Arrange my photos across scenes')}</button><p>{customPhotoCount ? t(`按上傳順序，每幕使用一張照片；不足時會循環使用。${customPhotoCount > scenes.length ? `目前先使用前 ${scenes.length} 張。` : ''}原版會先備份，文案與時長保留。`, `Use your photos in upload order, one per scene; repeat when there are fewer photos.${customPhotoCount > scenes.length ? ` The first ${scenes.length} photos will be used.` : ''} A version is backed up first. Copy and timing stay intact.`) : t('上傳自己的照片後，可一次安排到整片；不會自動判斷照片內容。', 'Upload your own photos to arrange them across the film. This does not analyze photo content.')}</p></div>
    </header>

    <div className="eml-scene-context">
      <span className="eml-context-label">{selectedScene ? t(`目前分鏡 · ${String(selectedSceneIndex + 1).padStart(2, '0')}`, `CURRENT SCENE · ${String(selectedSceneIndex + 1).padStart(2, '0')}`) : t('尚未選取分鏡', 'NO SCENE SELECTED')}</span>
      {selectedScene ? <><strong title={selectedScene.title}>{selectedScene.title}</strong><span className={`eml-assignment${assignedAsset ? '' : ' eml-assignment--empty'}`}><span className="eml-assignment-image">{assignedAsset ? <SourceImage key={assignedAsset.src} asset={assignedAsset}/> : <ImagePlus size={19} strokeWidth={1.4} aria-hidden="true"/>}</span><span>{assignedAsset ? <><span>{t('已套用圖片', 'Assigned image')}</span><strong title={assignedAsset.name}>{assignedAsset.name}</strong></> : t('點選下方圖片，套用到這一幕。', 'Choose an image below for this scene.')}</span></span></> : <p>{t('先從時間軸選取一幕，再挑選圖片。', 'Select a scene in the timeline, then choose its image.')}</p>}
    </div>

    {assets.length > 0 && <div className="eml-browse-controls">
      <label htmlFor={searchId} className="eml-sr-only">{t('依檔名搜尋圖片', 'Search images by filename')}</label>
      <div className="eml-search"><Search size={16} aria-hidden="true"/><input id={searchId} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('搜尋檔名', 'Search filenames')} autoComplete="off"/>{query && <button type="button" onClick={() => setQuery('')} aria-label={t('清除搜尋', 'Clear search')}><X size={15} aria-hidden="true"/></button>}</div>
      <div className="eml-filters" role="group" aria-label={t('依使用狀態篩選素材', 'Filter media by use')}>{filters.map(item => <button type="button" key={item.value} aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>{item.label}<span>{item.count}</span></button>)}</div>
      <p id={dragHelpId} className="eml-drag-help">{t('點選圖片套用，或拖到預覽畫面。', 'Click to assign an image, or drag it onto the preview.')}</p>
    </div>}

    <div className="eml-scroll">
      {!assets.length ? <div className="eml-empty"><span className="eml-empty-icon"><ImagePlus size={29} strokeWidth={1.2} aria-hidden="true"/></span><h3>{t('讓商品成為主角', 'Start with your product')}</h3><p>{t('上傳商品照片，為每一幕選好畫面。', 'Upload your product photos and choose an image for each scene.')}</p><button type="button" className="eml-empty-upload" onClick={onUpload}><Upload size={16} aria-hidden="true"/>{t('上傳第一張圖片', 'Upload your first image')}</button><span className="eml-empty-divider"/>
        <p>{t('還不知道要拍什麼？', 'Need help deciding what to shoot?')}</p><button type="button" className="eml-coach" onClick={onOpenCoach}><Camera size={17} aria-hidden="true"/>{t('打開拍攝指引', 'Open Shot Coach')}</button></div>
        : !visibleAssets.length ? <div className="eml-no-results"><Search size={25} strokeWidth={1.3} aria-hidden="true"/><h3>{t('沒有符合的圖片', 'No matching images')}</h3><p>{t('試試其他檔名，或清除篩選條件。', 'Try another filename or clear your filters.')}</p><button type="button" onClick={() => { setQuery(''); setFilter('all'); }}>{t('清除篩選', 'Clear filters')}</button></div>
        : <div className="eml-assets">{visibleAssets.map(asset => {
          const count = usage.get(asset.id) || 0;
          const isAssigned = selectedScene?.assetId === asset.id;
          const action = isAssigned ? t('目前分鏡的圖片', 'Assigned to the current scene') : selectedScene ? t('套用到目前分鏡', 'Assign to the current scene') : t('請先選取分鏡', 'Select a scene first');
          return <button
            type="button"
            key={asset.id}
            className={`eml-asset${isAssigned ? ' eml-asset--assigned' : ''}`}
            aria-label={`${asset.name} · ${action} · ${t(`已使用於 ${count} 幕`, `Used in ${count} ${count === 1 ? 'scene' : 'scenes'}`)}`}
            aria-pressed={isAssigned}
            aria-describedby={dragHelpId}
            disabled={!selectedScene}
            draggable={false}
            onDragStart={event => event.preventDefault()}
            onPointerDown={event => beginAssetDrag(event, asset)}
            onClick={event => {
              if (event.detail !== 0 && suppressedClick.current === asset.id) {
                suppressedClick.current = null;
                event.preventDefault();
                event.stopPropagation();
                return;
              }
              if (!isAssigned) onAssign(asset.id);
            }}
          >
            <span className="eml-thumbnail"><SourceImage key={asset.src} asset={asset}/>{isAssigned && <span className="eml-selected-mark"><Check size={13} strokeWidth={2.4} aria-hidden="true"/>{t('目前分鏡', 'Current scene')}</span>}<span className={`eml-usage${count ? ' eml-usage--used' : ''}`}>{count ? t(`${count} 幕使用`, `${count} ${count === 1 ? 'scene' : 'scenes'}`) : t('未使用', 'Unused')}</span></span>
            <span className="eml-asset-info"><strong title={asset.name}>{asset.name}</strong><span className="eml-source" title={asset.origin || t('未填寫來源', 'Source not recorded')}><span>{t('來源', 'Source')}</span>{asset.origin || t('未填寫來源', 'Not recorded')}</span></span>
          </button>;
        })}</div>}
    </div>

    {assets.length > 0 && <footer className="eml-footer"><span role="status" aria-live="polite">{t(`顯示 ${visibleAssets.length} / ${assets.length} 張`, `${visibleAssets.length} of ${assets.length} images`)}</span><button type="button" onClick={onOpenCoach}><Camera size={15} aria-hidden="true"/>{t('拍攝指引', 'Shot Coach')}</button></footer>}
    {draggingFiles && <div className="eml-drop-overlay" aria-hidden="true"><Upload size={31} strokeWidth={1.3}/><strong>{t('放開以上傳圖片', 'Drop to upload images')}</strong><span>{t('圖片會加入這份作品的素材庫', 'Add images to this film’s media library')}</span></div>}
    {assetDragGhost && createPortal(<div
      className={`eml-drag-ghost${assetDragGhost.overPreview ? ' eml-drag-ghost--ready' : ''}`}
      style={{ left: Math.min(Math.max(8, assetDragGhost.x + 16), Math.max(8, window.innerWidth - 256)), top: Math.min(Math.max(8, assetDragGhost.y + 16), Math.max(8, window.innerHeight - 88)) }}
      aria-hidden="true"
    ><span className="eml-drag-ghost-image"><SourceImage key={assetDragGhost.asset.src} asset={assetDragGhost.asset}/></span><span><strong>{assetDragGhost.asset.name}</strong><span>{assetDragGhost.overPreview ? t('放開以套用到目前分鏡', 'Release to assign to this scene') : t('拖到預覽畫面', 'Drag onto the preview')}</span></span>{assetDragGhost.overPreview && <Check size={17}/>}</div>, document.body)}
  </aside>;
}
