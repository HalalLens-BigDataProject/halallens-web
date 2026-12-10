import React from 'react';
import Seal from './Seal.jsx';
import { VALID } from '../utils/products.js';
import './HowItWorks.css';

export default function HowItWorks({ t }) {
  return (
    <section className="shell how" aria-labelledby="how-h">
      <h2 id="how-h">{t.howTitle}</h2>
      <ol className="steps">
        {t.steps.map(([title, text], index) => (
          <li key={title}><span className="n">{index + 1}</span><h3>{title}</h3><p>{text}</p></li>
        ))}
      </ol>
      <h3 className="classification-heading">{t.classificationTitle}</h3>
      <dl className="classification-guide">
        {VALID.map((status) => (
          <div className={'card v-' + status} key={status}>
            <dt><Seal status={status} size={28} />{t.verdict[status]}</dt>
            <dd>{t.classificationGuide[status]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
