// src/components/DraggableKanbanView.tsx

import React from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import RoundSelector from './RoundSelector';
import { 
  EnhancedApplication,
  ApplicationStatus,
  ApplicationTier,
  SortingCategory,
  APPLICATION_STATUS_LABELS,
  APPLICATION_TIER_LABELS,
  STATUS_COLORS,
  TIER_COLORS
} from '../types/enhancedApplication';

interface DraggableKanbanViewProps {
  applications: EnhancedApplication[];
  sortingCategory: SortingCategory;
  onStatusUpdate: (appId: string, status: ApplicationStatus) => void;
  onApplicationUpdate: (appId: string, updates: Partial<EnhancedApplication>) => void;
  onDeleteApplication: (appId: string) => void;
}

const DraggableKanbanView: React.FC<DraggableKanbanViewProps> = ({
  applications,
  sortingCategory,
  onStatusUpdate,
  onApplicationUpdate,
  onDeleteApplication
}) => {

  const handleOnDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;
    
    if (!destination) return;
    
    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }

    // 根据分类模式处理拖拽
    if (sortingCategory === SortingCategory.TIER) {
      // 按梯队分类时，更新梯队
      const newTier = destination.droppableId as ApplicationTier;
      onApplicationUpdate(draggableId, { tier: newTier });
    } else {
      // 按状态分类时，更新状态
      const newStatus = destination.droppableId as ApplicationStatus;
      onStatusUpdate(draggableId, newStatus);
    }
  };

  // 获取分组
  const getGroups = () => {
    if (sortingCategory === SortingCategory.TIER) {
      return Object.values(ApplicationTier);
    } else if (sortingCategory === SortingCategory.REGION) {
      // 按地区分组
      const regions = Array.from(new Set(applications.map(app => app.location)));
      return regions;
    } else if (sortingCategory === SortingCategory.PROGRAM_TYPE) {
      // 按专业分组
      const types = Array.from(new Set(applications.map(app => app.programType)));
      return types;
    } else {
      // 默认按状态分组
      return Object.values(ApplicationStatus);
    }
  };

  // 获取分组标题
  const getGroupTitle = (group: string) => {
    if (sortingCategory === SortingCategory.TIER) {
      return APPLICATION_TIER_LABELS[group as ApplicationTier] || group;
    } else if (sortingCategory === SortingCategory.REGION || sortingCategory === SortingCategory.PROGRAM_TYPE) {
      return group;
    } else {
      return APPLICATION_STATUS_LABELS[group as ApplicationStatus] || group;
    }
  };

  // 获取分组颜色
  const getGroupColor = (group: string) => {
    if (sortingCategory === SortingCategory.TIER) {
      return TIER_COLORS[group as ApplicationTier] || '#6c757d';
    } else {
      return STATUS_COLORS[group as ApplicationStatus] || '#6c757d';
    }
  };

  // 根据分组筛选应用
  const getApplicationsForGroup = (group: string) => {
    if (sortingCategory === SortingCategory.TIER) {
      return applications.filter(app => app.tier === group);
    } else if (sortingCategory === SortingCategory.REGION) {
      return applications.filter(app => app.location === group);
    } else if (sortingCategory === SortingCategory.PROGRAM_TYPE) {
      return applications.filter(app => app.programType === group);
    } else {
      return applications.filter(app => app.status === group);
    }
  };

  const groups = getGroups();

  return (
    <div style={{ 
      padding: '1rem',
      background: 'var(--morandi-bg-primary)',
      minHeight: '100vh'
    }}>
      <DragDropContext onDragEnd={handleOnDragEnd}>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(4, 1fr)', 
          gap: '1rem',
          width: '100%'
        }}>
          {groups.map((group) => {
            const groupApplications = getApplicationsForGroup(group);
            const groupColor = getGroupColor(group);
            
            return (
              <div key={group} style={{
                background: 'white',
                borderRadius: '6px',
                border: `1px solid rgba(181, 160, 130, 0.15)`,
                borderTop: `2.5px solid ${groupColor}`,
                minHeight: '200px',
                maxHeight: '600px',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}>
                <div style={{
                  padding: '0.7rem 0.9rem',
                  background: `${groupColor}08`,
                  borderBottom: `1px solid rgba(181, 160, 130, 0.1)`
                }}>
                  <h4 style={{
                    margin: 0,
                    color: 'var(--morandi-text-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.82rem',
                    fontWeight: '700',
                    letterSpacing: '0.02em'
                  }}>
                    {getGroupTitle(group)}
                    <span style={{
                      background: `${groupColor}30`,
                      color: groupColor,
                      padding: '0.1rem 0.45rem',
                      borderRadius: '3px',
                      fontSize: '0.72rem',
                      fontWeight: '600'
                    }}>
                      {groupApplications.length}
                    </span>
                  </h4>
                </div>

                <Droppable droppableId={group}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      style={{
                        flex: 1,
                        padding: '0.8rem',
                        backgroundColor: snapshot.isDraggingOver ? 'rgba(181, 160, 130, 0.08)' : 'transparent',
                        transition: 'all 0.2s ease',
                        overflow: 'auto'
                      }}
                    >
                      {groupApplications.map((application, index) => (
                        <Draggable 
                          key={application.id} 
                          draggableId={application.id} 
                          index={index}
                        >
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              style={{
                                ...provided.draggableProps.style,
                                marginBottom: '0.5rem'
                              }}
                            >
                              <ApplicationCard 
                                application={application}
                                isDragging={snapshot.isDragging}
                                onDelete={onDeleteApplication}
                                onStatusUpdate={onStatusUpdate}
                                onUpdate={onApplicationUpdate}
                              />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
};

// 应用卡片组件
const ApplicationCard: React.FC<{
  application: EnhancedApplication;
  isDragging: boolean;
  onDelete: (appId: string) => void;
  onStatusUpdate: (appId: string, status: ApplicationStatus) => void;
  onUpdate: (appId: string, updates: Partial<EnhancedApplication>) => void;
}> = ({ application, isDragging, onDelete, onStatusUpdate, onUpdate }) => {
  const dotColor = (done: boolean) =>
    done ? 'var(--morandi-success)' : 'var(--morandi-text-muted)';

  return (
    <div className={`kanban-card${isDragging ? ' is-dragging' : ''}`}>
      <button
        className="kanban-card-delete"
        onClick={(e) => {
          e.stopPropagation();
          if (window.confirm(`确定要删除 ${application.university} - ${application.programName} 吗？`)) {
            onDelete(application.id);
          }
        }}
        title="删除"
      >
        ×
      </button>

      <div className="kanban-card-header">
        <div className="kanban-card-university">{application.university}</div>
        <div className="kanban-card-program">{application.programName}</div>
      </div>

      <div className="kanban-badges">
        <span className="kanban-badge" style={{ backgroundColor: STATUS_COLORS[application.status] + '20', color: STATUS_COLORS[application.status] }}>
          {APPLICATION_STATUS_LABELS[application.status]}
        </span>
        <span className="kanban-badge" style={{ backgroundColor: TIER_COLORS[application.tier] + '20', color: TIER_COLORS[application.tier] }}>
          {APPLICATION_TIER_LABELS[application.tier]}
        </span>
      </div>

      <RoundSelector
        originalDDLText={application.dates.originalDDLText || new Date(application.dates.applicationDeadline).toLocaleDateString()}
        selectedRoundId={application.dates.selectedRoundId}
        onRoundChange={(roundId, deadline) => {
          onUpdate(application.id, {
            dates: { ...application.dates, selectedRoundId: roundId, applicationDeadline: deadline }
          });
        }}
      />

      <div className="kanban-progress">
        <div className="kanban-progress-dots">
          <div className="kanban-dot" style={{ backgroundColor: dotColor(application.languageTests.some(t => t.status === 'completed')) }} title="语言考试" />
          <div className="kanban-dot" style={{ backgroundColor: dotColor(application.standardizedTests.some(t => t.status === 'completed')) }} title="标化考试" />
          <div className="kanban-dot" style={{ backgroundColor: dotColor(application.recommendationRequirements.some(r => r.status === 'completed')) }} title="推荐信" />
          <div className="kanban-dot" style={{ backgroundColor: dotColor(application.documents.essays === 'completed') }} title="文书" />
        </div>
        <div className="kanban-progress-label">语言 · 标化 · 推荐 · 文书</div>
      </div>
    </div>
  );
};

export default DraggableKanbanView;