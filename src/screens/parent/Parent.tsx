// Parent screen. Opens only through the gate. Before any setting, an uninstalled
// app shows how to install it (iPad: Safari and the installed app do not share data).

import { useEffect, useState } from 'react';
import { useApp } from '../../app/AppContext.tsx';
import { installUpdate, isInstalled, useUpdateReady } from '../../app/appUpdate.ts';
import { useOfflineState } from '../../app/offline.ts';
import { t } from '../../i18n.ts';
import { backupDue } from '../../storage/backupFile.ts';
import { IconButton } from '../../ui/IconButton.tsx';
import { HomeIcon } from '../../ui/Icons.tsx';
import { AboutSection } from './AboutSection.tsx';
import { AudioSection } from './AudioSection.tsx';
import { BackupSection } from './BackupSection.tsx';
import { BookSection, LettersSection } from './CurriculumSections.tsx';
import { SkillMapSection } from './SkillMapSection.tsx';
import { HomeSection } from './HomeSection.tsx';
import { TeacherSection } from './TeacherSection.tsx';
import { GuideSection } from './GuideSection.tsx';
import { ParentGate } from './ParentGate.tsx';
import { OtherSection, TimeSection } from './SettingsSections.tsx';
import { TodaySection } from './TodaySection.tsx';
import type { ReactNode } from 'react';
import type { UiKey } from '../../i18n.ts';

/** A section folded under its title, so the screen opens on the card at a glance. */
function Fold({ title, children }: { title: UiKey; children: ReactNode }) {
  return (
    <details className="parent-fold">
      <summary>{t(title)}</summary>
      {children}
    </details>
  );
}

function StorageStatus() {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted);
  }, []);
  if (persisted === null) return null;
  return (
    <p className={persisted ? 'help' : 'warn-text'}>
      {persisted ? t('parent.storage.persistent') : t('parent.storage.notPersistent')}{' '}
      {!persisted && (
        <button type="button" className="parent-button subtle" onClick={() => void navigator.storage.persist().then(setPersisted)}>
          {t('parent.storage.request')}
        </button>
      )}
    </p>
  );
}

/** Whether the app can already play without internet; nothing on the dev server. */
function OfflineStatus() {
  const state = useOfflineState();
  if (state === 'unknown') return null;
  return (
    <p className={`offline-status ${state === 'ready' ? 'help' : 'warn-text'}`}>
      {t(`parent.offline.${state}`)}
      {/* iPad and iPhone: the installed app keeps its own copy, apart from Safari's */}
      {state !== 'unsupported' && !isInstalled() && <> {t('parent.offline.notInstalled')}</>}
    </p>
  );
}

function InstallNotice({ onContinue }: { onContinue(): void }) {
  return (
    <section className="parent-card install">
      <h2>{t('parent.install.title')}</h2>
      <p>{t('parent.install.body')}</p>
      <p>{t('parent.install.ios')}</p>
      <p>{t('parent.install.android')}</p>
      <button type="button" className="parent-button" onClick={onContinue}>
        {t('parent.install.continue')}
      </button>
    </section>
  );
}

export function Parent({ onClose }: { onClose(): void }) {
  const { db, child, settings } = useApp();
  const [unlocked, setUnlocked] = useState(false);
  const [installAck, setInstallAck] = useState(isInstalled);
  const [hasProgress, setHasProgress] = useState(false);
  // decided once per visit, so choosing the chapter does not fold it away under the parent's finger
  const [bookFirst] = useState(settings.upToUnit === null);
  const updateReady = useUpdateReady();

  useEffect(() => {
    void db.answers.count().then((n) => setHasProgress(n > 0));
  }, [db, child.id]);

  if (!unlocked) return <ParentGate onPass={() => setUnlocked(true)} onCancel={onClose} />;

  return (
    <main className="parent-screen">
      <header className="parent-header">
        <h1>{t('parent.title')}</h1>
        <IconButton label={t('parent.close')} onClick={onClose}>
          <HomeIcon />
        </IconButton>
      </header>
      {/* also before installing: a new family should know when it is safe to go offline */}
      <OfflineStatus />
      {!installAck ? (
        <InstallNotice onContinue={() => setInstallAck(true)} />
      ) : (
        <>
          {updateReady && (
            <p className="warn-text">
              {t('parent.update.ready')}{' '}
              <button type="button" className="parent-button primary" onClick={installUpdate}>
                {t('parent.update.install')}
              </button>
            </p>
          )}
          <StorageStatus />
          {backupDue(settings.lastBackupAt, hasProgress) && <p className="warn-text">{t('parent.backupDue')}</p>}
          {/* until a chapter is set, it is the first thing to do, above the guide */}
          {bookFirst && <BookSection />}
          <GuideSection open={!hasProgress && !bookFirst} />
          {hasProgress && <TodaySection />}
          {!bookFirst && (
            <Fold title="parent.section.book">
              <BookSection />
            </Fold>
          )}
          <Fold title="parent.section.skills">
            <SkillMapSection />
          </Fold>
          <Fold title="parent.section.home">
            <HomeSection />
          </Fold>
          {settings.grade <= 2 && (
            <Fold title="parent.section.teacher">
              <TeacherSection />
            </Fold>
          )}
          <Fold title="parent.section.letters">
            <LettersSection />
          </Fold>
          <Fold title="parent.section.time">
            <TimeSection />
          </Fold>
          <Fold title="parent.section.audio">
            <AudioSection />
          </Fold>
          <Fold title="parent.section.other">
            <OtherSection />
          </Fold>
          <Fold title="parent.section.backup">
            <BackupSection />
          </Fold>
          <Fold title="parent.section.about">
            <AboutSection />
          </Fold>
        </>
      )}
    </main>
  );
}
