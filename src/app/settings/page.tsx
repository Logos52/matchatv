import type { Metadata } from "next";

import { FramesSetting, UpNextSetting } from "@/components/library";
import { ReaderSettings } from "@/components/matcha/reader-settings";
import { readingClass, sectionTitleClass } from "@/components/ui";
import { PageHeader } from "@/components/page-header";
import { ShortcutsSection } from "@/components/settings/shortcuts-section";

export const metadata: Metadata = { title: "Settings" };

export default function Settings() {
  return (
    <div className={readingClass}>
      <PageHeader title="Settings" />
      <section aria-labelledby="general-title">
        <h2 id="general-title" className={`mb-3 ${sectionTitleClass}`}>General</h2>
        <FramesSetting />
      </section>
      <section aria-labelledby="playback-title" className="mt-8">
        <h2 id="playback-title" className={`mb-3 ${sectionTitleClass}`}>Playback</h2>
        <UpNextSetting />
      </section>
      <section aria-labelledby="chinese-title" className="mt-8">
        <h2 id="chinese-title" className={`mb-3 ${sectionTitleClass}`}>Chinese view</h2>
        <ReaderSettings />
      </section>
      <ShortcutsSection />
    </div>
  );
}
