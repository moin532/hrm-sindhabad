import { Fragment } from "react";

export function render420xText(text: string, _xClassName = "model_x") {
  if (!text) return text;
  return text.split(/(EX420|420x|CMX|SuperBackhoe|SuperRetro|Dannii)/gi).map((part, i) => {
    if (/^(EX420|420x)$/i.test(part)) {
      return (
        <span key={i} className="notranslate" translate="no">
          EX420
        </span>
      );
    }
    if (/^CMX$/i.test(part)) {
      return (
        <span key={i} className="notranslate" translate="no">
          CMX
        </span>
      );
    }
    if (/^(SuperBackhoe|SuperRetro|Dannii)$/i.test(part)) {
      return (
        <span key={i} className="notranslate" translate="no">
          {/^dannii$/i.test(part) ? "Dannii" : part}
        </span>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}
