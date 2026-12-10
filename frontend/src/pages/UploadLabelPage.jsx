import React, { useEffect, useRef, useState } from 'react';
import { analyzeIngredients } from '../api/analysis.js';
import { readLabel } from '../utils/readLabel.js';
import './UploadLabelPage.css';

export default function UploadLabelPage({ lang, onBack }) {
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
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function chooseImage(event) {
    const nextFile = event.target.files[0];
    if (!nextFile) return;
    setOcrMessage(null);
    if (!/^image\/(png|jpeg|webp)$/.test(nextFile.type)) {
      setFile(null);
      setError(true);
      event.target.value = '';
      return;
    }
    setError(false);
    setFile(nextFile);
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
            <textarea id="label-ingredients" rows={5} readOnly={reading || analyzing} value={ingredients}
              onChange={(event) => updateIngredients(event.target.value)}
              placeholder={ar ? 'اكتبي المكونات من الصورة' : 'Type the ingredients from the image'} />
            <p>{ar ? 'وضع تجريبي لعرض مسار التحليل.' : 'Demo mode for previewing the analysis workflow.'}</p>
            <button type="submit" className="detail-button" disabled={!ingredients.trim() || reading || analyzing}>
              {ar ? 'حلّلي المكونات' : 'Analyze ingredients'}
            </button>
            <div role="status">
              {analyzing && <p>{ar ? 'قيد التحليل التجريبي…' : 'Running demo analysis…'}</p>}
              {analysis.state === 'error' && <p>{ar ? 'تعذّر تجهيز النص. اكتبي مكوّنًا واحدًا على الأقل.' : 'Could not prepare the text. Enter at least one ingredient.'}</p>}
              {analysis.state === 'success' && (
                <section className="why">
                  <h2>{ar ? 'نتيجة تجريبية' : 'Demo result'}</h2>
                  <p>{ar ? 'التصنيف غير محدد. بانتظار ربط خدمة التحليل.' : 'Unknown classification. Analysis service integration is pending.'}</p>
                </section>
              )}
            </div>
          </form>
        </div>
      </article>
    </main>
  );
}
