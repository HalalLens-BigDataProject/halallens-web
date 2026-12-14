import { useEffect, useRef, useState } from 'react';
import { analyzeIngredients } from '../api/analysis.js';
import Seal from '../components/Seal.jsx';
import { readLabel } from '../utils/readLabel.js';
import './UploadLabelPage.css';

function LabelVerdict({ verdict, ar, t }) {
  const { status, ingredients } = verdict;
  return (
    <section className={'card product-report v-' + status}>
      <header className="card-top">
        <Seal status={status} size={52} />
        <div>
          <h2>{ar ? 'نتيجة المنتج بناءً على المكوّنات المقروءة' : 'Product result based on the ingredients read'}</h2>
          <strong className="verdict">{t.verdict[status]}</strong>
        </div>
      </header>
      <div className="card-body">
        <section className="why">
          <h3>{t.why}</h3>
          <p>{t.verdictNote[status]}</p>
          {ingredients.length > 0 && (
            <p>
              <bdi>{ingredients.slice(0, 3).join(ar ? '، ' : ', ')}</bdi>
              {ingredients.length > 3 && <span> +{ingredients.length - 3}</span>}
            </p>
          )}
        </section>
        <small className="muted">{t.disclaimer}</small>
      </div>
    </section>
  );
}

export default function UploadLabelPage({ lang, t, onBack }) {
  const ar = lang === 'ar';
  const heading = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState(false);
  const [reading, setReading] = useState(false);
  const [ocrMessage, setOcrMessage] = useState(null);
  const [ingredients, setIngredients] = useState('');
  const [analysis, setAnalysis] = useState({ state: 'idle' });
  const analyzing = analysis.state === 'pending';

  function updateIngredients(text) {
    setIngredients(text);
    setAnalysis({ state: 'idle' });
  }

  async function submitAnalysis(event) {
    event.preventDefault();
    if (!ingredients.trim() || reading || analyzing) return;
    setAnalysis({ state: 'pending' });
    try {
      const result = await analyzeIngredients(ingredients.trim());
      setAnalysis({ state: 'success', result });
    } catch {
      setAnalysis({ state: 'error' });
    }
  }

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  function chooseImage(event) {
    const nextFile = event.target.files[0];
    if (!nextFile) return;

    updateIngredients('');
    setOcrMessage(null);

    if (!/^image\/(png|jpeg|webp)$/.test(nextFile.type)) {
      setFile(null);
      setPreview('');
      setError(true);
      event.target.value = '';
      return;
    }

    setError(false);
    setFile(nextFile);
    setPreview(URL.createObjectURL(nextFile));
  }

  async function recognizeImage() {
    if (!file || reading) return;
    setReading(true);
    setOcrMessage(null);
    try {
      const text = await readLabel(file);
      if (text) updateIngredients(text);
      setOcrMessage(text ? 'ready' : 'empty');
    } catch {
      setOcrMessage('failed');
    } finally {
      setReading(false);
    }
  }

  const messages = ar ? {
    ready: 'راجعي النص المستخرج وعدّليه إذا لزم.',
    empty: 'ما ظهر نص واضح. جرّبي صورة أوضح أو اكتبي المكونات يدويًا.',
    failed: 'تعذّرت قراءة الصورة. تأكدي من اتصال الإنترنت أو اكتبي النص يدويًا.',
  } : {
    ready: 'Review and edit the extracted text.',
    empty: 'No readable text found. Try a clearer image or type the ingredients.',
    failed: 'Could not read the image. Check your connection or type the ingredients.',
  };

  return (
    <main className="shell detail-page">
      <button type="button" className="detail-button" onClick={onBack}>
        {ar ? 'العودة للبحث' : 'Back to search'}
      </button>
      <article className="card label-upload">
        <header className="card-top">
          <h1 ref={heading} tabIndex={-1}>{ar ? 'رفع صورة المكونات' : 'Upload ingredient label'}</h1>
        </header>
        <div className="card-body">
          <p>{ar ? 'اختاري صورة واضحة يظهر فيها نص المكونات.' : 'Choose a clear photo of the ingredient list.'}</p>
          <label htmlFor="label-image">{ar ? 'صورة الملصق' : 'Label image'}</label>
          <input id="label-image" type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage} disabled={reading || analyzing} />
          {error && <p role="alert">{ar ? 'اختاري صورة JPG أو PNG أو WebP.' : 'Choose a JPG, PNG, or WebP image.'}</p>}
          {preview && <img className="label-preview" src={preview} alt={ar ? 'معاينة صورة الملصق' : 'Label image preview'} />}
          <button type="button" className="detail-button" disabled={!file || reading || analyzing} onClick={recognizeImage}>
            {reading ? (ar ? 'جاري قراءة الصورة…' : 'Reading image…') : (ar ? 'اقرئي الصورة' : 'Read image')}
          </button>
          <div role="status">{ocrMessage && messages[ocrMessage]}</div>
          <form className="label-analysis" onSubmit={submitAnalysis}>
            <label htmlFor="label-ingredients">{ar ? 'نص المكونات' : 'Ingredient text'}</label>
            <textarea id="label-ingredients" rows={5} maxLength={6000} readOnly={reading || analyzing} value={ingredients}
              onChange={(event) => updateIngredients(event.target.value)}
              placeholder={ar ? 'اكتبي المكونات من الصورة' : 'Type the ingredients from the image'} />
            <p>{ar ? 'راجعي القائمة كاملة وافصلي المكوّنات بفواصل أو أسطر.' : 'Review the full list and separate ingredients with commas or new lines.'}</p>
            <button type="submit" className="detail-button" disabled={!ingredients.trim() || reading || analyzing}>
              {ar ? 'حلّلي المكونات' : 'Analyze ingredients'}
            </button>
            <div role="status">
              {analyzing && <p>{ar ? 'جاري فحص المكونات…' : 'Checking ingredients…'}</p>}
              {analysis.state === 'error' && <p>{ar ? 'تعذر الفحص. تحققي من الاتصال وأدخلي من 1 إلى 100 مكوّن.' : 'Check your connection and enter 1–100 ingredients.'}</p>}
            </div>
            {analysis.state === 'success' && (
              <>
                {analysis.result.verdict && <LabelVerdict verdict={analysis.result.verdict} ar={ar} t={t} />}
                <section className="why">
                  <h2>{ar ? 'نتائج قاعدة المعرفة' : 'Knowledge base results'}</h2>
                  <ul>{analysis.result.items.map(item => (
                    <li key={item.name}>
                      <bdi>{item.name}{item.canonical && item.canonical !== item.name && ' · ' + item.canonical}</bdi>
                      {' — '}<strong>{t.verdict[item.status] || t.verdict.unknown}</strong>
                      {item.reason && <p dir="auto">{item.reason}</p>}
                      {item.evidence?.filter(e=>/^https?:\/\//i.test(e?.url)).map((e,i)=>
                        <p key={i}><a href={e.url} target="_blank" rel="noreferrer">{e.title || e.source || e.url}</a></p>)}
                    </li>
                  ))}</ul>
                </section>
              </>
            )}
          </form>
        </div>
      </article>
    </main>
  );
}
