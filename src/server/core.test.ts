import { describe, expect, it } from 'vitest';
import { handle } from './core';
import { memoryStore } from './memoryStore';
import { sha256 } from './sha256';

describe('sha256', () => {
  it('matches known values', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
});

describe('server', () => {
  const setup = () => {
    const store = memoryStore();
    const call = (req: Record<string, unknown>) => handle(store, req) as any;
    const klass = call({ action: 'createClass', teacherName: 'Ms. Tabor', className: 'Room 4', passcode: 'roar1' });
    const t = (op: string, data: Record<string, unknown> = {}) =>
      call({ action: 'teacher', classId: klass.id, passcode: 'roar1', op, data });
    return { store, call, klass, t };
  };

  it('creates a class and lists it without the passcode', () => {
    const { call } = setup();
    const list = call({ action: 'listClasses' });
    expect(list).toHaveLength(1);
    expect(list[0].teacherName).toBe('Ms. Tabor');
    expect(JSON.stringify(list)).not.toContain('passHash');
  });

  it('refuses a wrong passcode', () => {
    const { call, klass } = setup();
    expect(() => call({ action: 'teacher', classId: klass.id, passcode: 'nope', op: 'load' })).toThrow(/passcode/);
  });

  it('lets a kid join once per name and capitalizes it', () => {
    const { call, klass } = setup();
    const a = call({ action: 'join', classId: klass.id, name: '  maya ', avatar: '🦊' });
    const b = call({ action: 'join', classId: klass.id, name: 'Maya', avatar: '🐼' });
    expect(a.name).toBe('Maya');
    expect(b.id).toBe(a.id);
    expect(call({ action: 'roster', classId: klass.id })).toHaveLength(1);
  });

  it('shows a kid only the assignments meant for them', () => {
    const { call, klass, t } = setup();
    const maya = call({ action: 'join', classId: klass.id, name: 'Maya', avatar: '🦊' });
    const leo = call({ action: 'join', classId: klass.id, name: 'Leo', avatar: '🐯' });
    const g = t('saveGroup', { name: 'Bluebirds', studentIds: [maya.id] });
    t('saveAssignment', { title: 'Everyone', targetType: 'class', level: 'sounds', skill: 'rhyme' });
    t('saveAssignment', { title: 'Group', targetType: 'group', targetIds: [g.id], level: 'words', skill: 'build' });
    t('saveAssignment', { title: 'Leo only', targetType: 'student', targetIds: [leo.id], level: 'stories', skill: 'read' });
    t('saveAssignment', { title: 'Off', active: false, targetType: 'class', level: 'sounds', skill: 'chains' });
    const titles = (id: string) => call({ action: 'home', classId: klass.id, studentId: id }).assignments.map((a: any) => a.title).sort();
    expect(titles(maya.id)).toEqual(['Everyone', 'Group']);
    expect(titles(leo.id)).toEqual(['Everyone', 'Leo only']);
  });

  it('saves results once, counts stars and reports them to the teacher', () => {
    const { call, klass, t } = setup();
    const maya = call({ action: 'join', classId: klass.id, name: 'Maya', avatar: '🦊' });
    const result = {
      id: 'r_1', classId: klass.id, studentId: maya.id, level: 'sounds', skill: 'rhyme', label: 'Rhyming',
      correct: 7, total: 8, stars: 3, seconds: 95, assignmentId: 'a_x', details: [{ item: 'cat', answer: 'hat', correct: true, tries: 1 }],
      ts: new Date().toISOString(),
    };
    call({ action: 'saveResult', result });
    call({ action: 'saveResult', result }); // a retry from the device
    const home = call({ action: 'home', classId: klass.id, studentId: maya.id, since: '2000-01-01' });
    expect(home.stars).toBe(3);
    expect(home.doneToday).toEqual({ a_x: 3 });
    const data = t('load');
    expect(data.results).toHaveLength(1);
    expect(data.results[0].percent).toBe(88);
    expect(data.results[0].studentName).toBe('Maya');
  });

  it('removes a deleted student from groups', () => {
    const { call, klass, t } = setup();
    const maya = call({ action: 'join', classId: klass.id, name: 'Maya', avatar: '🦊' });
    t('saveGroup', { name: 'G', studentIds: [maya.id] });
    t('deleteStudent', { id: maya.id });
    expect(t('load').groups[0].studentIds).toEqual([]);
  });
});
