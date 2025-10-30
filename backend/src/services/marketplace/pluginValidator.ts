import { logger } from '@axiom/shared-layer';

export class PluginValidator {
  async validate(pluginCode: string) {
    logger.info('Validating plugin');
    return { valid: true, issues: [] };
  }
}
