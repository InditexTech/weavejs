// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import {
  type WeaveAwarenessChange,
  type WeaveNodeMutexLock,
  type WeaveUser,
  type WeaveUserMutexLock,
} from '@inditextech/weave-types';
import { Weave } from '@/weave';
import { type Logger } from 'pino';
import { WEAVE_CONNECTED_USER_INFO_KEY } from '@/plugins/connected-users/constants';
import { v4 as uuidv4 } from 'uuid';
import type {
  WeaveMutexLockChangeEvent,
  WeaveNodesBusyChangeEvent,
  WeaveNodesLock,
} from './types';

// the lock of `setMutexLock`, also the only one of clients that publish no list
const DEFAULT_LOCK_ID = 'default';

type Lock = WeaveUserMutexLock<unknown> & { busy?: boolean };
type PublishedLock = Lock & { id: string };

export class WeaveMutexManager {
  private readonly instance: Weave;
  private readonly logger: Logger;
  // user id -> lock id -> lock, oldest first
  private readonly userMutexLocked: Map<string, Map<string, Lock>> = new Map();
  private readonly nodeMutexLocked: Map<string, WeaveNodeMutexLock<unknown>> =
    new Map();
  private readonly WEAVE_USER_MUTEX_LOCK_KEY = 'userMutexLock';
  private readonly WEAVE_USER_MUTEX_LOCKS_KEY = 'userMutexLocks';

  constructor(instance: Weave) {
    this.instance = instance;
    this.logger = this.instance.getChildLogger('mutex-manager');
    this.logger.debug('Mutex manager created');

    this.init();
  }

  private init(): void {
    this.setupMutexManager();
  }

  private setupMutexManager(): void {
    this.instance.addEventListener(
      'onConnectedUsersChange',
      (users: Record<string, WeaveUser>) => {
        const actUser = this.instance.getStore().getUser();
        const userMutexKeys = Array.from(this.userMutexLocked.keys());
        for (const userMutexKey of userMutexKeys) {
          if (actUser.id !== userMutexKey && !users[userMutexKey]) {
            const info = this.getUserMutexLock(userMutexKey);
            if (info) {
              const user = info.user;
              this.releaseMutexLockRemote(user);
            }
          }
        }
      }
    );

    this.instance.addEventListener(
      'onAwarenessChange',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (changes: WeaveAwarenessChange<string, any>[]) => {
        const actUser = this.instance.getStore().getUser();

        for (const change of changes) {
          const remoteUser = change[WEAVE_CONNECTED_USER_INFO_KEY];

          if (!remoteUser) {
            continue;
          }

          if (actUser.id === remoteUser.id) {
            continue;
          }

          this.syncRemoteLocks(remoteUser, change);
        }
      }
    );
  }

  private syncRemoteLocks(
    user: WeaveUser,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    change: WeaveAwarenessChange<string, any>
  ): void {
    const list = change[this.WEAVE_USER_MUTEX_LOCKS_KEY] as
      | PublishedLock[]
      | undefined;
    const single = change[this.WEAVE_USER_MUTEX_LOCK_KEY] as Lock | undefined;

    let incoming: PublishedLock[] = [];
    if (Array.isArray(list)) {
      incoming = list;
    } else if (single !== undefined) {
      incoming = [{ ...single, id: DEFAULT_LOCK_ID }];
    }

    const userMutexKey = this.getUserMutexKey(user);
    const known = [...(this.userMutexLocked.get(userMutexKey) ?? [])];

    for (const [lockId, lock] of known) {
      const stillHeld = incoming.some(
        (next) =>
          next.id === lockId &&
          next.operation === lock.operation &&
          next.busy === lock.busy &&
          next.nodeIds.join() === lock.nodeIds.join()
      );
      if (!stillHeld) {
        this.logger.debug(`Asked for release for remote user: ${user.name}`);
        this.releaseLock(user, lockId, false);
      }
    }

    for (const { id, nodeIds, operation, metadata, busy } of incoming) {
      if (!this.userMutexLocked.get(userMutexKey)?.has(id)) {
        this.logger.debug(`Asked for lock for remote user: ${user.name}`);
        this.addLock(
          user,
          id,
          { nodeIds, operation, metadata, busy },
          false
        );
      }
    }
  }

  async acquireMutexLock(
    { nodeIds, operation }: { nodeIds: string[]; operation: string },
    action: () => void | Promise<void>
  ): Promise<void> {
    const lockAcquired = this.setMutexLock({ nodeIds, operation });

    if (lockAcquired) {
      await Promise.resolve(action());
      this.releaseMutexLock();
    }
  }

  /** The `setMutexLock` lock of a user, or else their oldest one. */
  getUserMutexLock<T>(userMutexKey: string): WeaveUserMutexLock<T> | undefined {
    const locks = this.userMutexLocked.get(userMutexKey);

    return (locks?.get(DEFAULT_LOCK_ID) ?? locks?.values().next().value) as
      | WeaveUserMutexLock<T>
      | undefined;
  }

  getNodeMutexLock<T>(nodeMutexKey: string): WeaveUserMutexLock<T> | undefined {
    if (this.nodeMutexLocked.get(nodeMutexKey)) {
      return this.nodeMutexLocked.get(nodeMutexKey) as WeaveUserMutexLock<T>;
    }

    return undefined;
  }

  getUserMutexKey(user?: WeaveUser): string {
    const store = this.instance.getStore();
    let userInfo = store.getUser();
    if (user !== undefined) {
      userInfo = user;
    }
    return userInfo.id;
  }

  getNodeMutexKey(nodeId: string): string {
    return nodeId;
  }

  setMutexLockRemote<T>(
    {
      nodeIds,
      operation,
      metadata,
    }: { nodeIds: string[]; operation: string; metadata?: T },
    user: WeaveUser
  ): boolean {
    return this.setMutexLock(
      {
        nodeIds,
        operation,
        metadata,
      },
      user,
      false
    );
  }

  setMutexLock<T>(
    {
      nodeIds,
      operation,
      metadata,
    }: {
      nodeIds: string[];
      operation: string;
      metadata?: T;
    },
    userInfo: WeaveUser | undefined = undefined,
    sendAwareness: boolean = true
  ): boolean {
    const user = userInfo ?? this.instance.getStore().getUser();

    return this.addLock(
      user,
      DEFAULT_LOCK_ID,
      { nodeIds, operation, metadata },
      sendAwareness
    );
  }

  acquireNodesLock<T>(
    nodeIds: string[],
    { operation, metadata }: { operation: string; metadata?: T }
  ): WeaveNodesLock | null {
    const user = this.instance.getStore().getUser();
    const lockId = uuidv4();

    if (!this.addLock(user, lockId, { nodeIds, operation, metadata }, true)) {
      return null;
    }

    return { release: () => this.releaseLock(user, lockId, true) };
  }

  setNodesBusy<T>(
    nodeIds: string[],
    {
      operation,
      metadata,
      keepSelected = false,
    }: { operation: string; metadata?: T; keepSelected?: boolean }
  ): WeaveNodesLock | null {
    const user = this.instance.getStore().getUser();
    const lockId = uuidv4();

    const added = this.addLock(
      user,
      lockId,
      { nodeIds, operation, metadata, busy: true },
      true,
      keepSelected
    );
    if (!added) {
      return null;
    }

    return { release: () => this.releaseLock(user, lockId, true) };
  }

  getBusyNodeIds(): string[] {
    const ids: string[] = [];
    for (const locks of this.userMutexLocked.values()) {
      for (const lock of locks.values()) {
        if (lock.busy) {
          ids.push(...lock.nodeIds);
        }
      }
    }

    return ids;
  }

  releaseMutexLockRemote(user: WeaveUser): void {
    const locks = this.userMutexLocked.get(this.getUserMutexKey(user));

    // releasing deletes the entry being visited, which a Map iteration allows
    for (const lockId of locks?.keys() ?? []) {
      this.releaseLock(user, lockId, false);
    }
  }

  releaseMutexLock(
    userInfo: WeaveUser | undefined = undefined,
    sendAwareness: boolean = true
  ): void {
    const user = userInfo ?? this.instance.getStore().getUser();

    this.releaseLock(user, DEFAULT_LOCK_ID, sendAwareness);
  }

  // Locks all the nodes, or none when one of them is already held.
  private addLock(
    user: WeaveUser,
    lockId: string,
    {
      nodeIds,
      operation,
      metadata,
      busy,
    }: {
      nodeIds: string[];
      operation: string;
      metadata?: unknown;
      busy?: boolean;
    },
    sendAwareness: boolean,
    keepSelected?: boolean
  ): boolean {
    const userMutexKey = this.getUserMutexKey(user);
    const locks = this.userMutexLocked.get(userMutexKey) ?? new Map();

    const isTaken = nodeIds.some((nodeId) =>
      this.nodeMutexLocked.has(this.getNodeMutexKey(nodeId))
    );
    if (locks.has(lockId) || isTaken) {
      return false;
    }

    for (const nodeId of nodeIds) {
      this.nodeMutexLocked.set(this.getNodeMutexKey(nodeId), {
        user,
        operation,
        metadata,
      });
      this.instance.getStage().findOne(`#${nodeId}`)?.lockMutex(user);
    }

    locks.set(lockId, {
      user,
      nodeIds,
      operation,
      metadata,
      ...(busy && { busy }),
    });
    this.userMutexLocked.set(userMutexKey, locks);

    this.logger.debug(`Setting lock for user: ${user.name}`);
    this.notify(userMutexKey, sendAwareness);
    if (busy) {
      this.notifyBusy({ nodeIds, busy: true, keepSelected });
    }

    return true;
  }

  private releaseLock(
    user: WeaveUser,
    lockId: string,
    sendAwareness: boolean
  ): void {
    const userMutexKey = this.getUserMutexKey(user);
    const locks = this.userMutexLocked.get(userMutexKey);
    const lock = locks?.get(lockId);

    if (!locks || !lock) {
      return;
    }

    for (const nodeId of lock.nodeIds) {
      this.nodeMutexLocked.delete(this.getNodeMutexKey(nodeId));
      this.instance.getStage().findOne(`#${nodeId}`)?.releaseMutex();
    }

    locks.delete(lockId);
    if (locks.size === 0) {
      this.userMutexLocked.delete(userMutexKey);
    }

    this.logger.debug(`Releasing lock for user: ${user.name}`);
    this.notify(userMutexKey, sendAwareness);
    if (lock.busy) {
      this.notifyBusy({ nodeIds: lock.nodeIds, busy: false });
    }
  }

  private notifyBusy(change: WeaveNodesBusyChangeEvent): void {
    this.instance.emitEvent<WeaveNodesBusyChangeEvent>(
      'onNodesBusyChange',
      change
    );
  }

  private notify(userMutexKey: string, sendAwareness: boolean): void {
    if (sendAwareness) {
      const store = this.instance.getStore();
      const locks = [...(this.userMutexLocked.get(userMutexKey) ?? [])].map(
        ([id, lock]) => ({ id, ...lock })
      );
      // the list first: an empty one tells new clients that nothing is held,
      // while older clients only read the single field
      store.setAwarenessInfo(this.WEAVE_USER_MUTEX_LOCKS_KEY, locks);
      store.setAwarenessInfo(this.WEAVE_USER_MUTEX_LOCK_KEY, locks[0]);
    }

    this.instance.emitEvent<WeaveMutexLockChangeEvent>('onMutexLockChange', {
      locks: [...this.userMutexLocked.keys()],
    });
  }
}
