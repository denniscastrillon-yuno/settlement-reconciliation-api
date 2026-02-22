import { PrismaClient } from '@prisma/client';
import { IPspFeeRepository } from '../../../domain/interfaces/repositories/IPspFeeRepository.js';
import { PspFeeConfigDTO } from '../../../application/dto/PspFeeConfigDTO.js';

export class PrismaFeeRepository implements IPspFeeRepository {
  constructor(private prisma: PrismaClient) {}

  async findAllActive(): Promise<PspFeeConfigDTO[]> {
    const configs = await this.prisma.pspFeeConfiguration.findMany({
      where: { isActive: true },
    });

    return configs.map((c) => ({
      id: c.id,
      pspName: c.pspName,
      feeType: c.feeType,
      feeValue: c.feeValue,
      flatFee: c.flatFee || undefined,
      tieredRules: c.tieredRules ? JSON.parse(c.tieredRules) : undefined,
      currency: c.currency,
      isActive: c.isActive,
    }));
  }

  async upsert(config: PspFeeConfigDTO): Promise<PspFeeConfigDTO> {
    const data = {
      pspName: config.pspName,
      feeType: config.feeType,
      feeValue: config.feeValue,
      flatFee: config.flatFee || null,
      tieredRules: config.tieredRules ? JSON.stringify(config.tieredRules) : null,
      currency: config.currency,
      isActive: config.isActive !== undefined ? config.isActive : true,
    };

    const result = await this.prisma.pspFeeConfiguration.upsert({
      where: { pspName: config.pspName },
      update: data,
      create: { ...data },
    });

    return {
      id: result.id,
      pspName: result.pspName,
      feeType: result.feeType,
      feeValue: result.feeValue,
      flatFee: result.flatFee || undefined,
      tieredRules: result.tieredRules ? JSON.parse(result.tieredRules) : undefined,
      currency: result.currency,
      isActive: result.isActive,
    };
  }
}
