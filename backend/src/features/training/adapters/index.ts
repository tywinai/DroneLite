import { productionTrainingAdapterRegistry } from '../adapter.js';
import { assemblyAdapter } from './assembly.js';
import { circuitAdapter } from './circuit.js';
import { faultAdapter } from './fault.js';
import { flightAdapter } from './flight.js';
import { structureAdapter } from './structure.js';

/**
 * Registers the five production module adapters into the shared registry. This
 * module has an import side effect and must be imported exactly once (from the
 * training service). Re-registering the same (module, version) key throws.
 */
let registered = false;

export function registerProductionTrainingAdapters(): void {
  if (registered) return;
  productionTrainingAdapterRegistry.register(structureAdapter);
  productionTrainingAdapterRegistry.register(circuitAdapter);
  productionTrainingAdapterRegistry.register(assemblyAdapter);
  productionTrainingAdapterRegistry.register(faultAdapter);
  productionTrainingAdapterRegistry.register(flightAdapter);
  registered = true;
}
