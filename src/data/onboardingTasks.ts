import { TaskItem } from '../types';

export function getOnboardingTasks(): TaskItem[] {
  const now = new Date();

  // Today 18:00
  const today18 = new Date(now);
  today18.setHours(18, 0, 0, 0);
  const pad = (n: number) => n.toString().padStart(2, '0');
  const today18Iso = `${today18.getFullYear()}-${pad(today18.getMonth() + 1)}-${pad(today18.getDate())}T18:00:00`;

  // Tomorrow 10:00
  const tomorrow10 = new Date(now.getTime() + 24 * 3600 * 1000);
  tomorrow10.setHours(10, 0, 0, 0);
  const tomorrow10Iso = `${tomorrow10.getFullYear()}-${pad(tomorrow10.getMonth() + 1)}-${pad(tomorrow10.getDate())}T10:00:00`;

  return [
    {
      id: 'guide-task-gesture',
      title: '长按此卡片拖拽樱桃喂给右侧悬浮伴侣，或左滑延后与删除',
      rawInput: '长按此卡片拖拽樱桃喂给右侧悬浮伴侣，或左滑延后与删除 今天 18:00 #新手引导 #手势交互',
      category: '即刻完成',
      urgencyScore: 0.9,
      tags: ['新手引导', '手势交互'],
      dueDate: '今天 18:00',
      dueDateIso: today18Iso,
      dueTimestamp: today18.getTime(),
      completed: false,
      createdAt: now.getTime(),
      updatedAt: now.getTime(),
      notes: [
        '点击左侧樱桃图标可开启专注时钟；长按卡片将化成樱桃，拖向右侧悬浮伴侣即可完成任务'
      ]
    },
    {
      id: 'guide-task-input',
      title: '在下方输入框试试自然语言录入',
      rawInput: '在下方输入框试试自然语言录入 明天 10:00 #新手引导 #智能解析',
      category: '近期完成',
      urgencyScore: 0.6,
      tags: ['新手引导', '智能解析'],
      dueDate: '明天 10:00',
      dueDateIso: tomorrow10Iso,
      dueTimestamp: tomorrow10.getTime(),
      completed: false,
      createdAt: now.getTime() - 1000,
      updatedAt: now.getTime() - 1000,
      notes: [
        '输入如「今天下午1-2点，开金融产品平台商务谈判会议」，将自动提取时间段、标题与标签'
      ]
    }
  ];
}
