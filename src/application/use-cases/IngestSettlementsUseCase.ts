import { v4 as uuidv4 } from 'uuid';
import { Settlement } from '../../domain/entities/Settlement.js';
import { Money } from '../../domain/value-objects/Money.js';
import { ISettlementRepository } from '../../domain/interfaces/repositories/ISettlementRepository.js';
import { SettlementDTO, SettlementIngestResponse } from '../dto/SettlementDTO.js';

export class IngestSettlementsUseCase {
  constructor(private settlementRepository: ISettlementRepository) {}

  async execute(settlements: SettlementDTO[]): Promise<SettlementIngestResponse> {
    const domainSettlements = settlements.map((dto) => {
      return new Settlement({
        id: dto.id || uuidv4(),
        transactionReference: dto.transactionReference,
        pspName: dto.pspName,
        settlementAmount: new Money(dto.settlementAmount, dto.currency),
        currency: dto.currency,
        settledAt: new Date(dto.settledAt),
        pspBatchId: dto.pspBatchId,
        pspFeeAmount: dto.pspFeeAmount,
        settlementBatchId: dto.settlementBatchId,
        metadata: dto.metadata ? JSON.stringify(dto.metadata) : undefined,
      });
    });

    const inserted = await this.settlementRepository.bulkCreate(domainSettlements);

    return {
      inserted,
      message: `Successfully ingested ${inserted} settlements`,
    };
  }
}
