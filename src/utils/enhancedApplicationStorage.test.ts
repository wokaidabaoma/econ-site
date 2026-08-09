import { EnhancedApplicationStorageManager } from './enhancedApplicationStorage';
import {
  EnhancedApplication,
  ApplicationStatus,
  ApplicationRound,
  ApplicationTier,
  SortingCategory,
  TestStatus,
  TestRequirement,
  RecommendationStatus,
  DocumentStatus,
  InterviewStatus,
} from '../types/enhancedApplication';

// localStorage mock
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock, writable: true });

function buildMockApp(overrides: Partial<EnhancedApplication> = {}): EnhancedApplication {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    id: 'test-id-1',
    programId: 'Harvard-MBA',
    university: 'Harvard',
    programName: 'MBA',
    programType: 'Business',
    location: 'US',
    dates: {
      applicationDeadline: new Date('2026-12-01'),
      round: ApplicationRound.ROUND_1,
    },
    languageTests: [{
      type: 'TOEFL',
      requirement: TestRequirement.REQUIRED,
      minScore: '100',
      status: TestStatus.NOT_TAKEN,
    }],
    standardizedTests: [{
      type: 'GMAT',
      requirement: TestRequirement.RECOMMENDED,
      status: TestStatus.NOT_TAKEN,
    }],
    recommendationRequirements: [],
    totalRecommendationsRequired: 2,
    documents: {
      resume: DocumentStatus.IN_PROGRESS,
      essays: DocumentStatus.IN_PROGRESS,
    },
    interview: { status: InterviewStatus.NO_INTERVIEW },
    status: ApplicationStatus.NOT_OPEN,
    statusHistory: [{ status: ApplicationStatus.NOT_OPEN, date: now, notes: '' }],
    tier: ApplicationTier.TARGET,
    sortingCategory: SortingCategory.TIER,
    createdAt: now,
    updatedAt: now,
    notes: '',
    ...overrides,
  };
}

describe('EnhancedApplicationStorageManager', () => {
  let manager: EnhancedApplicationStorageManager;

  beforeEach(() => {
    localStorageMock.clear();
    manager = new EnhancedApplicationStorageManager();
  });

  // --- getApplications ---

  test('returns empty array when localStorage has no data', () => {
    expect(manager.getApplications()).toEqual([]);
  });

  test('returns empty array when localStorage data is corrupt JSON', () => {
    localStorageMock.setItem('enhanced_application_tracker_data', '{bad json');
    expect(manager.getApplications()).toEqual([]);
  });

  // --- save/get round-trip ---

  test('persists applications and retrieves them', () => {
    const app = buildMockApp();
    manager.saveApplications([app], []);

    const result = manager.getApplications();
    expect(result).toHaveLength(1);
    expect(result[0].university).toBe('Harvard');
    expect(result[0].programName).toBe('MBA');
  });

  test('dates are deserialized as Date objects after round-trip', () => {
    const app = buildMockApp();
    manager.saveApplications([app], []);

    const result = manager.getApplications();
    expect(result[0].dates.applicationDeadline).toBeInstanceOf(Date);
    expect(result[0].createdAt).toBeInstanceOf(Date);
  });

  // --- deleteApplication ---

  test('removes only the targeted application', () => {
    const app1 = buildMockApp({ id: 'a1', university: 'Harvard', programId: 'Harvard-MBA' });
    const app2 = buildMockApp({ id: 'a2', university: 'MIT', programName: 'MFin', programId: 'MIT-MFin' });
    manager.saveApplications([app1, app2], []);

    manager.deleteApplication('a1');

    const remaining = manager.getApplications();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].university).toBe('MIT');
  });

  // --- recommenders ---

  test('returns empty array when no recommenders saved', () => {
    expect(manager.getRecommenders()).toEqual([]);
  });

  test('addRecommender persists and returns new recommender with id', () => {
    const rec = manager.addRecommender({
      name: 'Prof. Smith',
      title: 'Professor',
      institution: 'MIT',
      email: 'smith@mit.edu',
      relationship: 'advisor',
    });

    expect(rec.id).toBeTruthy();
    expect(manager.getRecommenders()).toHaveLength(1);
    expect(manager.getRecommenders()[0].name).toBe('Prof. Smith');
  });

  // --- export / import ---

  test('exportToJSON / importFromJSON round-trips data correctly', () => {
    const app = buildMockApp();
    manager.saveApplications([app], []);

    const json = manager.exportToJSON();
    localStorageMock.clear();

    manager.importFromJSON(json);

    const result = manager.getApplications();
    expect(result).toHaveLength(1);
    expect(result[0].university).toBe('Harvard');
  });

  test('importFromJSON throws on missing applications field', () => {
    expect(() => manager.importFromJSON('{"version":"2.0"}')).toThrow();
  });

  test('importFromJSON throws on invalid JSON', () => {
    expect(() => manager.importFromJSON('{bad')).toThrow();
  });

  // --- statistics ---

  test('getStatistics returns correct total count', () => {
    manager.saveApplications([buildMockApp({ id: 'a1' }), buildMockApp({ id: 'a2' })], []);
    expect(manager.getStatistics().total).toBe(2);
  });

  test('getStatistics counts byStatus correctly', () => {
    const app = buildMockApp({ status: ApplicationStatus.SUBMITTED });
    manager.saveApplications([app], []);

    const stats = manager.getStatistics();
    expect(stats.byStatus[ApplicationStatus.SUBMITTED]).toBe(1);
    expect(stats.byStatus[ApplicationStatus.NOT_OPEN]).toBe(0);
  });
});
