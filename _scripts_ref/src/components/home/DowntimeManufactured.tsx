import Image from "next/image";
import Link from "next/link";
import { render420xText } from "@/components/BrandText";
import { homeContent } from "@/lib/content";

const { downtime } = homeContent;

export default function DowntimeManufactured() {
  return (
    <section className="h-section h-group">
      <div className="h-contentLayer">
        <div className="wrapper">
          <div className="h-downtime_main">
            <div className="h-top_content">
              <div className="h-left_img">
                <Image
                  src={downtime.animationSrc}
                  alt="Backhoe loader animation"
                  width={1920}
                  height={1080}
                  sizes="(max-width: 991px) 100vw, 50vw"
                  style={{ width: "100%", height: "auto" }}
                  unoptimized
                />
              </div>
              <div>
                <h2>
                  <span>{downtime.heading.accent}</span> {downtime.heading.base}
                </h2>
                <p>{render420xText(downtime.description)}</p>
              </div>
            </div>
            <div className="h-bottom_content">
              <div className="h-left">
                <div className="h-box">
                  <div className="h-icon_box">
                    <Image width={64} height={64} src={downtime.partsBox.icon} alt="Red Cube Icon" style={{ width: "100%", height: "auto" }} />
                  </div>
                  <div className="h-box_content">
                    <h3>{downtime.partsBox.title}</h3>
                    <p>{downtime.partsBox.description}</p>
                  </div>
                </div>
              </div>
              <div className="h-right">
                <Link href={downtime.partsBox.cta.href}>{downtime.partsBox.cta.label}</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
