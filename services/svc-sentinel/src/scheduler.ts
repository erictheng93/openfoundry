/**
 * Background Scheduler — evaluates SCHEDULE-type monitors periodically.
 *
 * Runs every 60 seconds. For each active monitor with a SCHEDULE trigger,
 * checks if the cron pattern matches the current minute. If so, fetches
 * data from svc-objects, evaluates conditions, and executes effects.
 */

import type { MonitorStore } from "./store/monitor-store.js";
import type { PgMonitorStore } from "./store/pg-monitor-store.js";
import type { PgExecutionLog } from "./store/pg-execution-log.js";
import type { ExecutionLog } from "./store/execution-log.js";
import type { EffectExecutor } from "./effects/effect-executor.js";
import { DataFetcher, type ThresholdQuery } from "./data-fetcher.js";
import { evaluateTrigger } from "./triggers/trigger-evaluator.js";

export interface SchedulerConfig {
  intervalMs: number;
  objectsServiceUrl: string;
  ontologyServiceUrl: string;
}

export class Scheduler {
  private ticking = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly fetcher: DataFetcher;

  constructor(
    private readonly monitorStore: MonitorStore | PgMonitorStore,
    private readonly executionLog: ExecutionLog | PgExecutionLog,
    private readonly effectExecutor: EffectExecutor,
    private readonly config: SchedulerConfig,
  ) {
    this.fetcher = new DataFetcher(config.objectsServiceUrl, config.ontologyServiceUrl);
  }

  start(): void {
    if (this.timer) return;
    console.log(`[Scheduler] Starting — checking every ${this.config.intervalMs / 1000}s`);
    this.timer = setInterval(() => {
      void this.tick().catch((error) => console.error("[Scheduler] Tick failed:", error));
    }, this.config.intervalMs);
    this.timer.unref(); // Don't prevent process exit
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      console.log("[Scheduler] Stopped");
    }
  }

  /**
   * One scheduler tick — evaluate all active SCHEDULE monitors.
   */
  async tick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      await this.runTick();
    } finally {
      this.ticking = false;
    }
  }

  private async runTick(): Promise<void> {
    const monitors = (await this.monitorStore.listMonitors()).filter(
      (m) => m.status === "ACTIVE" && m.trigger.type === "SCHEDULE",
    );

    if (monitors.length === 0) return;

    const now = new Date();

    for (const monitor of monitors) {
      try {
        const { intervalMinutes } = monitor.trigger.config;
        const trigger = intervalMinutes
          ? { ...monitor.trigger, config: { intervalMinutes } }
          : monitor.trigger;
        const shouldFire = evaluateTrigger(trigger, { now }).fired;
        if (!shouldFire) continue;

        // Check threshold condition if present
        const thresholdConfig = monitor.trigger.config as {
          objectType?: string;
          property?: string;
          operator?: string;
          threshold?: number;
        };

        let alertMessage = `Scheduled alert: ${monitor.name}`;
        let violated = true;

        if (thresholdConfig.objectType && thresholdConfig.property && thresholdConfig.threshold !== undefined) {
          const query: ThresholdQuery = {
            objectType: thresholdConfig.objectType,
            ontologyRid: monitor.ontologyRid,
            property: thresholdConfig.property,
            operator: (thresholdConfig.operator as ThresholdQuery["operator"]) ?? "lt",
            value: thresholdConfig.threshold,
          };
          const result = await this.fetcher.evaluateThreshold(query);
          violated = result.violated;
          if (violated) {
            alertMessage = `${monitor.name}: ${result.matchCount} objects match condition (${query.property} ${query.operator} ${query.value})`;
          }
        }

        if (!violated) continue;

        // Update last triggered
        const { triggered } = await this.monitorStore.triggerMonitor(monitor.rid);
        if (!triggered) continue;

        // Execute effects
        const context = {
          monitorRid: monitor.rid,
          monitorName: monitor.name,
          triggerType: "SCHEDULE",
          timestamp: now.toISOString(),
          data: { message: alertMessage },
        };
        const results = await this.effectExecutor.executeAll(monitor.effects, context);

        // Log execution
        const execution = await this.executionLog.startExecution(monitor.rid, {
          triggerType: "SCHEDULE",
          message: alertMessage,
        });
        await this.executionLog.completeExecution(execution.rid, results);

        console.log(`[Scheduler] Fired: ${monitor.name} → ${results.length} effects`);
      } catch (err) {
        console.error(`[Scheduler] Error evaluating monitor ${monitor.name}:`, err);
        const execution = await this.executionLog.startExecution(monitor.rid, { triggerType: "SCHEDULE" });
        await this.executionLog.failExecution(
          execution.rid,
          err instanceof Error ? err.message : String(err),
        );
      }
    }
  }
}
