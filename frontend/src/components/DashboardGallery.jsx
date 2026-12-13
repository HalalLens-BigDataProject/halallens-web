import { useRef, useState } from 'react';
import './DashboardGallery.css';

const boards = [
  ['overview', 'Classification overview', 'نظرة عامة على التصنيف'],
  ['pipeline-bloom-performance', 'Pipeline & Bloom performance', 'أداء المعالجة وفلتر بلوم'],
  ['streaming-analytics', 'Streaming analytics', 'تحليلات البث المباشر'],
  ['spark-batch', 'Spark batch analytics', 'تحليلات المعالجة الدفعية'],
];

export default function DashboardGallery({ ar }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(null);
  const title = ar ? 'صور لوحات Kibana' : 'Kibana dashboards';
  const label = i => boards[i][ar ? 2 : 1];
  const src = i => import.meta.env.BASE_URL + 'dashboards/' + boards[i][0] + '.png';
  const move = step => setIndex(i => (i + step + boards.length) % boards.length);
  return (
    <>
      <button type="button" className="ghost hero-upload" aria-haspopup="dialog"
        onClick={() => { setOpen(true); dialog.current.showModal(); }}>{title}</button>
      <dialog ref={dialog} className="hl-gallery" aria-labelledby="gallery-title"
        onClose={() => { setOpen(false); setIndex(null); }}
        onKeyDown={e => {
          if (index === null) return;
          if (e.key === 'ArrowRight') move(ar ? -1 : 1);
          if (e.key === 'ArrowLeft') move(ar ? 1 : -1);
        }}>
        <div className="hl-gallery-head">
          <h2 id="gallery-title">{index === null ? title : label(index)}</h2>
          <button type="button" onClick={() => dialog.current.close()}>{ar ? 'إغلاق' : 'Close'}</button>
        </div>
        {open && (index === null ? <>
          <p>{ar ? 'صور محفوظة من Kibana. اختاري لوحة لتكبيرها.' : 'Saved Kibana screenshots. Select a dashboard to enlarge it.'}</p>
          <div className="hl-gallery-grid">
            {boards.map(([id], i) => <button type="button" key={id}
              onClick={() => { setIndex(i); dialog.current.scrollTop = 0; }}>
              <img src={src(i)} alt="" />
              <span>{label(i)}</span>
            </button>)}
          </div>
        </> : <>
          <div className="hl-gallery-tools">
            <button type="button" onClick={() => setIndex(null)}>{ar ? 'كل اللوحات' : 'All dashboards'}</button>
            <button type="button" onClick={() => move(-1)}>{ar ? 'السابق' : 'Previous'}</button>
            <bdi dir="ltr" aria-live="polite">{index + 1} / 4</bdi>
            <button type="button" onClick={() => move(1)}>{ar ? 'التالي' : 'Next'}</button>
            <a href={src(index)} target="_blank" rel="noreferrer">{ar ? 'فتح بالحجم الأصلي' : 'Open full size'} ↗</a>
          </div>
          <img className="hl-gallery-full" src={src(index)} alt={label(index)} />
        </>)}
      </dialog>
    </>
  );
}
