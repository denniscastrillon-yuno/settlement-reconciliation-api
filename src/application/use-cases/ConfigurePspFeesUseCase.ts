import { FeeType } from '../../domain/services/FeeCalculator.js';
import { IPspFeeRepository } from '../../domain/interfaces/repositories/IPspFeeRepository.js';
import { PspFeeConfigDTO } from '../dto/PspFeeConfigDTO.js';

export { PspFeeConfigDTO };

export class ConfigurePspFeesUseCase {
  constructor(private feeRepository: IPspFeeRepository) {}

  async getAll(): Promise<PspFeeConfigDTO[]> {
    return this.feeRepository.findAllActive();
  }

  async upsert(config: PspFeeConfigDTO): Promise<PspFeeConfigDTO> {
    // Validate fee type
    if (!Object.values(FeeType).includes(config.feeType as FeeType)) {
      throw new Error(`Invalid fee type: ${config.feeType}. Valid types: ${Object.values(FeeType).join(', ')}`);
    }

    return this.feeRepository.upsert(config);
  }
}
