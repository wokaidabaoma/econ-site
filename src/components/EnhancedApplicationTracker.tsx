// src/components/EnhancedApplicationTracker.tsx

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { 
  EnhancedApplication,
  ApplicationStatus,
  ApplicationTier,
  SortingCategory,
  Recommender,
  APPLICATION_STATUS_LABELS,
  APPLICATION_TIER_LABELS,
  APPLICATION_ROUND_LABELS,
  STATUS_COLORS,
  TIER_COLORS
} from '../types/enhancedApplication';
import { EnhancedApplicationStorageManager } from '../utils/enhancedApplicationStorage';
import { Import } from 'iconoir-react';
import '../App.css';
import './ApplicationTracker.css';
import DetailedTableView from './DetailedTableView';
import DraggableKanbanView from './DraggableKanbanView';

type ViewMode = 'kanban' | 'detailed';

interface StatisticsData {
  total: number;
  byStatus: Record<ApplicationStatus, number>;
  byTier: Record<ApplicationTier, number>;
  upcomingDeadlines: EnhancedApplication[];
  testProgress: {
    languageTestsCompleted: number;
    standardizedTestsCompleted: number;
    totalTests: number;
  };
  recommendationProgress: {
    completed: number;
    pending: number;
    notInvited: number;
  };
}

const EnhancedApplicationTracker: React.FC = () => {
  const [applications, setApplications] = useState<EnhancedApplication[]>([]);
  const [recommenders, setRecommenders] = useState<Recommender[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [sortingCategory, setSortingCategory] = useState<SortingCategory>(SortingCategory.TIER);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const storageManager = useMemo(() => new EnhancedApplicationStorageManager(), []);

  useEffect(() => {
    console.log('🚀 Enhanced Application Tracker component mounted');
    loadApplications();
    
    if (searchParams.get('imported') === 'true') {
      console.log('✅ Successfully imported from favorites');
    }
  }, [searchParams, storageManager]);

  const loadApplications = async () => {
    console.log('📋 Loading enhanced applications...');
    setLoading(true);
    try {
      const apps = storageManager.getApplications();
      const recs = storageManager.getRecommenders();
      setApplications(apps);
      setRecommenders(recs);
      console.log(`📋 Loaded ${apps.length} enhanced applications and ${recs.length} recommenders`);
      
      if (apps.length === 0) {
        checkForFavorites();
      }
    } catch (error) {
      console.error('❌ Failed to load enhanced applications:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkForFavorites = () => {
    try {
      const favoritesData = localStorage.getItem('program-favorites');
      if (favoritesData) {
        const favoriteIds = JSON.parse(favoritesData);
        if (Array.isArray(favoriteIds) && favoriteIds.length > 0) {
          console.log(`💡 Found ${favoriteIds.length} favorites available for import`);
        }
      }
    } catch (error) {
      console.error('Error checking favorites:', error);
    }
  };

  const handleExportJSON = () => {
    const json = storageManager.exportToJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `申请跟踪数据_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        storageManager.importFromJSON(ev.target?.result as string);
        loadApplications();
        alert('导入成功');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '未知错误';
        alert(`导入失败：${msg}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportFromFavorites = () => {
    console.log('🔄 Starting enhanced import from favorites...');
    
    try {
      const favoritesData = localStorage.getItem('program-favorites');
      if (!favoritesData) {
        alert('📭 收藏夹中没有找到可导入的项目\n\n请先在项目筛选器中收藏一些项目！');
        return;
      }

      const favoriteIds = JSON.parse(favoritesData);
      if (!Array.isArray(favoriteIds) || favoriteIds.length === 0) {
        alert('📭 收藏夹中没有找到可导入的项目\n\n请先在项目筛选器中收藏一些项目！');
        return;
      }

      console.log(`📥 Found ${favoriteIds.length} favorites to import`);

      const importedApps = storageManager.importFromFavorites();
      if (importedApps.length === 0) {
        alert('❌ 导入失败：无法解析收藏数据\n\n请检查收藏的项目格式是否正确');
        return;
      }

      console.log(`✅ Successfully imported ${importedApps.length} applications`);

      const existingProgramIds = new Set(applications.map(app => app.programId).filter(Boolean));
      const newApps = importedApps.filter(app => !existingProgramIds.has(app.programId));
      
      if (newApps.length === 0) {
        alert('ℹ️ 收藏夹中的项目已经全部导入到跟踪器中了');
        return;
      }

      const updatedApps = [...applications, ...newApps];
      setApplications(updatedApps);
      storageManager.saveApplications(updatedApps, recommenders);
      
      alert(`✅ 成功导入 ${newApps.length} 个新项目到申请跟踪器！\n\n${newApps.map(app => `• ${app.university} - ${app.programName}`).join('\n')}`);
      
      console.log(`🎉 Enhanced import completed: ${newApps.length} new applications added`);
    } catch (error) {
      console.error('❌ Enhanced import failed:', error);
      alert('❌ 导入失败，请稍后重试\n\n错误详情请查看控制台');
    }
  };

  const handleStatusUpdate = (appId: string, newStatus: ApplicationStatus) => {
    console.log(`🔄 Updating status for ${appId}: ${newStatus}`);
    
    const updatedApps = applications.map(app => 
      app.id === appId 
        ? {
            ...app, 
            status: newStatus,
            updatedAt: new Date(),
            statusHistory: [...app.statusHistory, {
              status: newStatus,
              date: new Date(),
              notes: ''
            }]
          }
        : app
    );
    setApplications(updatedApps);
    storageManager.saveApplications(updatedApps, recommenders);
    
    console.log(`✅ Status updated successfully`);
  };

  const handleApplicationUpdate = (appId: string, updates: Partial<EnhancedApplication>) => {
    console.log(`🔄 Updating application ${appId}:`, updates);
    
    const updatedApps = applications.map(app => 
      app.id === appId 
        ? {
            ...app,
            ...updates,
            updatedAt: new Date()
          }
        : app
    );
    setApplications(updatedApps);
    storageManager.saveApplications(updatedApps, recommenders);
    
    console.log(`✅ Application updated successfully`);
  };

  const handleDeleteApplication = (appId: string) => {
    const app = applications.find(a => a.id === appId);
    if (!app) return;

    if (window.confirm(`确定要删除这个申请项目吗？\n\n${app.university} - ${app.programName}\n\n此操作无法撤销。`)) {
      try {
        storageManager.deleteApplication(appId);
        setApplications(prev => prev.filter(app => app.id !== appId));
        console.log(`🗑️ Deleted application: ${app.university} - ${app.programName}`);
      } catch (error) {
        console.error('❌ Delete failed:', error);
        alert('删除失败，请稍后重试');
      }
    }
  };

  const handleAddRecommender = (recommender: Omit<Recommender, 'id'>) => {
    const newRecommender = storageManager.addRecommender(recommender);
    setRecommenders(prev => [...prev, newRecommender]);
    return newRecommender;
  };

  const getStatistics = (): StatisticsData => {
    return storageManager.getStatistics();
  };

  if (loading) {
    return (
      <div className="application-tracker tracker-loading">
        <div className="loading-container">
          <div className="loading-spinner-css" />
          <div className="loading-text">正在加载申请数据...</div>
          <div className="loading-sub">首次使用可能需要从收藏夹导入数据</div>
        </div>
      </div>
    );
  }

  return (
    <div className="application-tracker tracker-page-wrapper">
      {/* 页面头部 */}
      <EnhancedTrackerHeader
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        sortingCategory={sortingCategory}
        onSortingCategoryChange={setSortingCategory}
        onImportFavorites={handleImportFromFavorites}
        onExport={handleExportJSON}
        onImportJSON={handleImportJSON}
        onGoBack={() => navigate('/')}
        applicationCount={applications.length}
      />
      
      {/* 主要内容区域 */}
      {applications.length === 0 ? (
        <EnhancedEmptyState onImportFavorites={handleImportFromFavorites} />
      ) : (
        <EnhancedTrackerContent
          applications={applications}
          recommenders={recommenders}
          viewMode={viewMode}
          sortingCategory={sortingCategory}
          onStatusUpdate={handleStatusUpdate}
          onApplicationUpdate={handleApplicationUpdate}
          onDeleteApplication={handleDeleteApplication}
          onAddRecommender={handleAddRecommender}
          statistics={getStatistics()}
        />
      )}
    </div>
  );
};

// 增强版页面头部组件
interface EnhancedTrackerHeaderProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sortingCategory: SortingCategory;
  onSortingCategoryChange: (category: SortingCategory) => void;
  onImportFavorites: () => void;
  onExport: () => void;
  onImportJSON: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onGoBack: () => void;
  applicationCount: number;
}

const EnhancedTrackerHeader: React.FC<EnhancedTrackerHeaderProps> = ({
  viewMode,
  onViewModeChange,
  sortingCategory,
  onSortingCategoryChange,
  onImportFavorites,
  onExport,
  onImportJSON,
  onGoBack,
  applicationCount
}) => {
  return (
    <div className="tracker-header">
      {/* 面包屑 */}
      <div className="tracker-breadcrumb">
        <Link to="/">← 返回首页</Link>
        <div className="tracker-breadcrumb-links">
          <Link to="/favorites">我的收藏</Link>
          <span className="tracker-breadcrumb-sep">·</span>
          <Link to="/selector">项目筛选器</Link>
        </div>
      </div>

      {/* 标题 */}
      <div className="tracker-title-row">
        <h1>申请跟踪器</h1>
        {applicationCount > 0 && (
          <span className="tracker-count-badge">{applicationCount} 个项目</span>
        )}
      </div>
      <p className="tracker-subtitle">轮次选择 · 考试状态 · 推荐信跟踪 · 面试安排</p>

      {/* 工具栏 */}
      <div className="tracker-toolbar">
        <div className="tracker-view-switcher">
          {[
            { mode: 'kanban' as ViewMode, label: '看板' },
            { mode: 'detailed' as ViewMode, label: '详细表格' }
          ].map(({ mode, label }) => (
            <button
              key={mode}
              onClick={() => onViewModeChange(mode)}
              className={`tracker-view-btn${viewMode === mode ? ' active' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="tracker-sort-row">
          <span>分类方式:</span>
          <select
            value={sortingCategory}
            onChange={(e) => onSortingCategoryChange(e.target.value as SortingCategory)}
          >
            <option value={SortingCategory.TIER}>申请梯队</option>
            <option value={SortingCategory.REGION}>地区</option>
            <option value={SortingCategory.PROGRAM_TYPE}>专业类型</option>
          </select>
        </div>

        <button onClick={onImportFavorites} className="tracker-import-btn">
          <Import width={15} height={15} />
          从收藏夹导入
        </button>

        <div className="tracker-data-actions">
          <button onClick={onExport} className="tracker-export-btn">导出 JSON</button>
          <label className="tracker-import-label">
            导入 JSON
            <input type="file" accept=".json" onChange={onImportJSON} style={{ display: 'none' }} />
          </label>
        </div>
      </div>
    </div>
  );
};

// 增强版空状态组件
interface EnhancedEmptyStateProps {
  onImportFavorites: () => void;
}

const EnhancedEmptyState: React.FC<EnhancedEmptyStateProps> = ({ onImportFavorites }) => {
  const navigate = useNavigate();
  const [favoritesCount, setFavoritesCount] = useState(0);
  
  useEffect(() => {
    try {
      const favoritesData = localStorage.getItem('program-favorites');
      if (favoritesData) {
        const favoriteIds = JSON.parse(favoritesData);
        if (Array.isArray(favoriteIds)) {
          setFavoritesCount(favoriteIds.length);
        }
      }
    } catch (error) {
      console.error('Error checking favorites count:', error);
    }
  }, []);

  return (
    <div className="tracker-empty-state">
      <h2>开始申请管理</h2>
      <ul className="tracker-empty-desc">
        <li>轮次选择和智能截止日期提醒</li>
        <li>语言和标化考试状态跟踪</li>
        <li>推荐信管理系统</li>
        <li>文书和简历进度跟踪</li>
        <li>面试状态和安排管理</li>
        <li>项目梯队分类和拖拽排序</li>
      </ul>

      {favoritesCount > 0 && (
        <div className="tracker-empty-notice">
          你有 <strong>{favoritesCount}</strong> 个收藏项目可以导入
        </div>
      )}

      <div className="tracker-empty-actions">
        {favoritesCount > 0 ? (
          <>
            <button onClick={onImportFavorites} className="tracker-empty-btn-primary">
              导入 {favoritesCount} 个收藏项目
            </button>
            <button onClick={() => navigate('/favorites')} className="tracker-empty-btn-secondary">
              查看我的收藏
            </button>
          </>
        ) : (
          <>
            <button onClick={() => navigate('/selector')} className="tracker-empty-btn-primary">
              去项目筛选器收藏项目
            </button>
            <button onClick={onImportFavorites} className="tracker-empty-btn-secondary">
              检查收藏夹
            </button>
          </>
        )}
      </div>

      <div className="tracker-empty-tip">
        {favoritesCount > 0
          ? '导入后即可体验轮次管理、考试跟踪、推荐信管理等功能'
          : '先在项目筛选器中收藏项目，然后导入到跟踪器'
        }
      </div>
    </div>
  );
};

// 增强版主要内容区域组件
interface EnhancedTrackerContentProps {
  applications: EnhancedApplication[];
  recommenders: Recommender[];
  viewMode: ViewMode;
  sortingCategory: SortingCategory;
  onStatusUpdate: (appId: string, status: ApplicationStatus) => void;
  onApplicationUpdate: (appId: string, updates: Partial<EnhancedApplication>) => void;
  onDeleteApplication: (appId: string) => void;
  onAddRecommender: (recommender: Omit<Recommender, 'id'>) => Recommender;
  statistics: StatisticsData;
}

const EnhancedTrackerContent: React.FC<EnhancedTrackerContentProps> = ({
  applications,
  recommenders,
  viewMode,
  sortingCategory,
  onStatusUpdate,
  onApplicationUpdate,
  onDeleteApplication,
  onAddRecommender,
  statistics
}) => {
  switch (viewMode) {
    case 'kanban':
      return (
        <DraggableKanbanView 
          applications={applications}
          sortingCategory={sortingCategory}
          onStatusUpdate={onStatusUpdate}
          onApplicationUpdate={onApplicationUpdate}
          onDeleteApplication={onDeleteApplication}
        />
      );
    case 'detailed':
      return (
        <DetailedTableView 
          applications={applications}
          recommenders={recommenders}
          onApplicationUpdate={onApplicationUpdate}
          onDeleteApplication={onDeleteApplication}
          onAddRecommender={onAddRecommender}
        />
      );
    default:
      return <div>未知视图模式</div>;
  }
};

// 增强版仪表板视图
const EnhancedDashboardView: React.FC<{
  applications: EnhancedApplication[];
  statistics: StatisticsData;
  onStatusUpdate: (appId: string, status: ApplicationStatus) => void;
}> = ({ applications, statistics, onStatusUpdate }) => {
  return (
    <div className="enhanced-dashboard-view">
      {/* 状态统计 */}
      <div style={{ marginBottom: '2rem' }}>
        <h3 style={{ color: 'var(--primary-color)', marginBottom: '1rem' }}>
          申请状态分布
        </h3>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', 
          gap: '1rem'
        }}>
          {Object.entries(statistics.byStatus).map(([status, count]) => (
            <div key={status} style={{
              padding: '1rem',
              backgroundColor: STATUS_COLORS[status as ApplicationStatus] + '20',
              borderRadius: '8px',
              textAlign: 'center',
              border: `2px solid ${STATUS_COLORS[status as ApplicationStatus]}40`
            }}>
              <div style={{ 
                fontSize: '2rem', 
                fontWeight: 'bold',
                color: STATUS_COLORS[status as ApplicationStatus]
              }}>
                {count}
              </div>
              <div style={{ color: '#666', fontSize: '0.9rem' }}>
                {APPLICATION_STATUS_LABELS[status as ApplicationStatus]}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 梯队分布 */}
      <div style={{ marginBottom: '2rem' }}>
        <h3 style={{ color: 'var(--primary-color)', marginBottom: '1rem' }}>
          申请梯队分布
        </h3>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', 
          gap: '1rem'
        }}>
          {Object.entries(statistics.byTier).map(([tier, count]) => (
            <div key={tier} style={{
              padding: '1rem',
              backgroundColor: TIER_COLORS[tier as ApplicationTier] + '20',
              borderRadius: '8px',
              textAlign: 'center',
              border: `2px solid ${TIER_COLORS[tier as ApplicationTier]}40`
            }}>
              <div style={{ 
                fontSize: '2rem', 
                fontWeight: 'bold',
                color: TIER_COLORS[tier as ApplicationTier]
              }}>
                {count}
              </div>
              <div style={{ color: '#666', fontSize: '0.9rem' }}>
                {APPLICATION_TIER_LABELS[tier as ApplicationTier]}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 考试进度 */}
      <div style={{ marginBottom: '2rem' }}>
        <h3 style={{ color: 'var(--primary-color)', marginBottom: '1rem' }}>
          考试完成进度
        </h3>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
          gap: '1rem'
        }}>
          <div style={{
            padding: '1rem',
            backgroundColor: '#e8f5e8',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#2e7d32' }}>
              {statistics.testProgress.languageTestsCompleted + statistics.testProgress.standardizedTestsCompleted} / {statistics.testProgress.totalTests}
            </div>
            <div style={{ color: '#666', fontSize: '0.9rem' }}>考试完成数</div>
          </div>
          
          <div style={{
            padding: '1rem',
            backgroundColor: '#fff3e0',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#f57c00' }}>
              {Math.round((statistics.testProgress.languageTestsCompleted + statistics.testProgress.standardizedTestsCompleted) / Math.max(statistics.testProgress.totalTests, 1) * 100)}%
            </div>
            <div style={{ color: '#666', fontSize: '0.9rem' }}>完成百分比</div>
          </div>
        </div>
      </div>

      {/* 推荐信进度 */}
      <div style={{ marginBottom: '2rem' }}>
        <h3 style={{ color: 'var(--primary-color)', marginBottom: '1rem' }}>
          推荐信状态统计
        </h3>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', 
          gap: '1rem'
        }}>
          <div style={{
            padding: '1rem',
            backgroundColor: '#e8f5e8',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#2e7d32' }}>
              {statistics.recommendationProgress.completed}
            </div>
            <div style={{ color: '#666', fontSize: '0.9rem' }}>已完成</div>
          </div>
          
          <div style={{
            padding: '1rem',
            backgroundColor: '#fff3e0',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#f57c00' }}>
              {statistics.recommendationProgress.pending}
            </div>
            <div style={{ color: '#666', fontSize: '0.9rem' }}>待提交</div>
          </div>
          
          <div style={{
            padding: '1rem',
            backgroundColor: '#ffebee',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#d32f2f' }}>
              {statistics.recommendationProgress.notInvited}
            </div>
            <div style={{ color: '#666', fontSize: '0.9rem' }}>未发邀请</div>
          </div>
        </div>
      </div>

      {/* 即将到期的申请 */}
      {statistics.upcomingDeadlines.length > 0 && (
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ color: 'var(--primary-color)', marginBottom: '1rem' }}>
            即将到期的申请 ({statistics.upcomingDeadlines.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {statistics.upcomingDeadlines.map(application => (
              <div key={application.id} style={{
                padding: '1rem',
                backgroundColor: '#fff3cd',
                border: '1px solid #ffeaa7',
                borderRadius: '8px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div>
                  <strong>{application.university}</strong> - {application.programName}
                  <div style={{ fontSize: '0.9rem', color: '#666' }}>
                    {APPLICATION_ROUND_LABELS[application.dates.round]}
                  </div>
                </div>
                <div style={{ color: '#856404', textAlign: 'right' }}>
                  <div>{new Date(application.dates.applicationDeadline).toLocaleDateString()}</div>
                  <div style={{ fontSize: '0.8rem' }}>
                    {Math.ceil((new Date(application.dates.applicationDeadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))} 天后
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};




export default EnhancedApplicationTracker;