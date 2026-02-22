import { PspFeeConfigDTO } from '../../../application/dto/PspFeeConfigDTO.js';

export interface IPspFeeRepository {
  findAllActive(): Promise<PspFeeConfigDTO[]>;
  upsert(config: PspFeeConfigDTO): Promise<PspFeeConfigDTO>;
}
