import React from "react";
import { Icon, IconName } from "./Icon";

interface PageHeadProps {
  icon: IconName;
  kicker: string;
  title: string;
  lede: string;
  actions?: React.ReactNode;
}

export default function PageHead({ icon, kicker, title, lede, actions }: PageHeadProps) {
  return (
    <section className="page-head">
      <div className="hub-head-top">
        <div className="page-head-copy">
          <div className="page-head-row">
            <span className="page-head-icon" aria-hidden="true">
              <Icon name={icon} size={22} />
            </span>
            <div>
              <span className="page-kicker">{kicker}</span>
              <h1>{title}</h1>
            </div>
          </div>
          <p className="lede">{lede}</p>
        </div>
        {actions && <div className="hub-ctas">{actions}</div>}
      </div>
    </section>
  );
}
