/**
 * 客户端/脚本/单测统一的数据库便捷封装（小默宝 MerkelPal · 默克尔细胞癌工作台）。
 */
import { openStore, closeStore, migrate, tableNames, sha256 } from '../dsh/store.js';
import { seedDemoData, hasDemoData, METRIC_DEFS_SEED } from '../dsh/demo.js';
import {
  readBootstrap, readSubject, readDerivedStatus, bootstrapForExit,
  filterNonPrivate, buildDashboardSummary, buildExportBundle, buildAgentContext,
} from '../dsh/readmodels.js';
import { Workbench } from '../dsh/workbench.js';

export {
  openStore, closeStore, migrate, tableNames, sha256,
  seedDemoData, hasDemoData, METRIC_DEFS_SEED,
  readBootstrap, readSubject, readDerivedStatus, bootstrapForExit,
  filterNonPrivate, buildDashboardSummary, buildExportBundle, buildAgentContext,
  Workbench,
};

export function createDatabase({ file = ':memory:', seedDemo = true } = {}) {
  const db = openStore(file);
  const migration = migrate(db);
  const seeded = seedDemo ? seedDemoData(db) : { skipped: true, profiles: 0 };

  return {
    db,
    migration,
    seeded,
    tables: () => tableNames(db),
    listSubjects: () => db.prepare('SELECT profile_key, name, age, meta, is_demo, created_on FROM subjects ORDER BY rowid').all(),
    getSubject: (profileKey) => {
      const row = db.prepare('SELECT * FROM subjects WHERE profile_key = ?').get(profileKey);
      return row ? readSubject(db, row) : null;
    },
    createSubject: ({ profileKey, name, age = null, meta = '' }) => {
      const clean = String(name || '').trim();
      if (!clean) throw new Error('档案名称不能为空');
      const key = profileKey || ('local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6));
      db.prepare('INSERT INTO subjects (profile_key, name, age, meta, dash_keys, created_on, is_demo) VALUES (?,?,?,?,?,?,0)')
        .run(key, clean, age, meta, JSON.stringify(['NSE', 'MCPYV_TITER', 'LDH', 'SUN_PROTECT_SCORE']), new Date().toISOString().slice(0, 10));
      return key;
    },
    bootstrap: (exit = 'full') => (exit === 'full' ? readBootstrap(db) : bootstrapForExit(db, exit)),
    derivedStatus: (profileKey) => readDerivedStatus(db, profileKey),
    close: () => closeStore(db),
  };
}
