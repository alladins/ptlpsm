<!--
  원액 사용 내역 (원료 재고표) + 탱크 실재고 — 원액투입현황(RESIN) 하단

  - 전일재고: 직전 원액일지가 있으면 서버가 자동으로 채운다(prevStockAuto=true → 읽기 전용).
              없으면(첫 일지 등) 직접 입력.
  - 당일 사용량: 원료 설정의 «사용량 기준»이 직접 입력(MANUAL)인 원료만 입력, 나머지는 회차 투입량으로 자동.
  - 탱크 실재고: 탱크 칸에 ton 을 넣으면 탱크 합·장부와의 차이·용량 대비 비율이 계산되고,
                 발주 기준(%) 이하이면 «발주 필요» 표시 (저장할 때 알림 1번).
-->
<template>
  <div class="stock-table">
    <div v-if="stocks.length === 0" class="pl-empty">
      사용 중인 원료가 없습니다. [설정 › 원료]에서 원료를 확인하세요.
    </div>

    <!-- 넓은 화면 -->
    <div v-else-if="!narrow" class="pl-table-wrap">
      <table class="pl-table">
        <thead>
          <tr>
            <th rowspan="2">구분</th>
            <th rowspan="2">전일재고<br>(ton)</th>
            <th rowspan="2" class="g-input">입고량<br>(ton)</th>
            <th rowspan="2">입고량 누계<br>(ton)</th>
            <th rowspan="2">당일 사용량<br>(ton)</th>
            <th rowspan="2">사용량 누계<br>(ton)</th>
            <th rowspan="2">당일재고<br>(ton)</th>
            <th colspan="4" class="g-input">탱크 실재고(ton)</th>
            <th colspan="3">탱크 비교</th>
          </tr>
          <tr>
            <th class="g-input">A</th>
            <th class="g-input">B</th>
            <th class="g-input">워킹</th>
            <th class="g-input">단일</th>
            <th>탱크 합</th>
            <th>장부 − 탱크</th>
            <th>용량 대비</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in stocks" :key="s.materialId" :class="{ 'warn-row': cs(s).reorderAlert }">
            <td class="name">
              {{ s.materialName }}
              <div v-if="shareName(s)" class="pl-muted">{{ shareName(s) }} 탱크 같이 씀</div>
            </td>
            <td class="w-md" :class="{ 'pl-calc': !prevEditable(s) }">
              <ProductionNumInput v-if="prevEditable(s)" v-model="s.prevStockTon" allow-negative label="전일재고" />
              <template v-else>
                {{ fmtNum(cs(s).prevStockTon, 4) }}
                <div v-if="cs(s).prevStockAuto" class="pl-muted">직전 일지</div>
              </template>
            </td>
            <td class="w-md"><ProductionNumInput v-model="s.inboundTon" :readonly="readonly" label="입고량" /></td>
            <td class="pl-calc">{{ fmtNum(cs(s).inboundCumTon, 4) }}</td>
            <td class="w-md" :class="{ 'pl-calc': !usageEditable(s) }">
              <ProductionNumInput v-if="usageEditable(s)" v-model="s.usageTon" label="당일 사용량" />
              <template v-else>
                {{ fmtNum(cs(s).usageTon, 4) }}
                <div class="pl-muted">{{ s.usageSource === 'MANUAL' ? '직접 입력' : '자동' }}</div>
              </template>
            </td>
            <td class="pl-calc">{{ fmtNum(cs(s).usageCumTon, 4) }}</td>
            <td class="pl-calc strong">{{ fmtNum(cs(s).closingTon, 4) }}</td>
            <td v-for="code in TANK_COLS" :key="code" class="w-sm">
              <ProductionNumInput
                v-if="tankOf(s.materialId, code)"
                v-model="tankOf(s.materialId, code)!.levelTon"
                :readonly="readonly"
                :label="`${s.materialName} ${TANK_CODE_LABELS[code]}`"
              />
            </td>
            <td class="pl-calc">{{ fmtNum(cs(s).tankLevelSumTon, 4) }}</td>
            <td class="pl-calc">{{ fmtNum(cs(s).tankDiffTon, 4) }}</td>
            <td class="pl-calc">
              {{ fmtRate(cs(s).tankRate) }}
              <span v-if="cs(s).reorderAlert" class="pl-badge alert" :title="`발주 기준 ${s.reorderRate ?? '-'}% 이하`">
                <i class="fas fa-bell" /> 발주 필요
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 좁은 화면 -->
    <div v-else>
      <div v-for="s in stocks" :key="s.materialId" class="pl-card" :class="{ 'card-alert': cs(s).reorderAlert }">
        <div class="pl-card-head">
          <span>{{ s.materialName }}</span>
          <span v-if="cs(s).reorderAlert" class="pl-badge alert"><i class="fas fa-bell" /> 발주 필요</span>
        </div>
        <div class="pl-grid">
          <label class="pl-field">
            <span>전일재고(ton){{ cs(s).prevStockAuto ? ' · 직전 일지' : '' }}</span>
            <ProductionNumInput v-if="prevEditable(s)" v-model="s.prevStockTon" allow-negative label="전일재고" />
            <div v-else class="pl-calc-box">{{ fmtNum(cs(s).prevStockTon, 4) }}</div>
          </label>
          <label class="pl-field">
            <span>입고량(ton)</span>
            <ProductionNumInput v-model="s.inboundTon" :readonly="readonly" label="입고량" />
          </label>
          <label class="pl-field">
            <span>당일 사용량(ton)</span>
            <ProductionNumInput v-if="usageEditable(s)" v-model="s.usageTon" label="당일 사용량" />
            <div v-else class="pl-calc-box">{{ fmtNum(cs(s).usageTon, 4) }}</div>
          </label>
          <div class="pl-field"><span>당일재고(ton)</span><div class="pl-calc-box"><b>{{ fmtNum(cs(s).closingTon, 4) }}</b></div></div>
          <div class="pl-field"><span>입고 누계</span><div class="pl-calc-box">{{ fmtNum(cs(s).inboundCumTon, 4) }}</div></div>
          <div class="pl-field"><span>사용 누계</span><div class="pl-calc-box">{{ fmtNum(cs(s).usageCumTon, 4) }}</div></div>
          <template v-for="code in TANK_COLS" :key="code">
            <label v-if="tankOf(s.materialId, code)" class="pl-field">
              <span>{{ TANK_CODE_LABELS[code] }} 실재고(ton)</span>
              <ProductionNumInput v-model="tankOf(s.materialId, code)!.levelTon" :readonly="readonly" :label="TANK_CODE_LABELS[code]" />
            </label>
          </template>
          <div v-if="hasTank(s.materialId)" class="pl-field">
            <span>장부 − 탱크 / 용량 대비</span>
            <div class="pl-calc-box">{{ fmtNum(cs(s).tankDiffTon, 4) }} / {{ fmtRate(cs(s).tankRate) }}</div>
          </div>
        </div>
      </div>
    </div>
    <p class="pl-muted note">
      당일재고 = 전일재고 + 입고 − 사용 · 누계는 매월 1일부터 · 발주 필요 = 탱크 실재고 ÷ 탱크 용량이 발주 기준(%) 이하
      (탱크 용량이 비어 있으면 표시하지 않음)
    </p>
  </div>
</template>

<script setup lang="ts">
import ProductionNumInput from './ProductionNumInput.vue'
import { TANK_CODE_LABELS, fmtNum, fmtRate } from '~/services/production-log.service'
import type { MaterialStock, TankCode, TankLevel } from '~/services/production-log.service'

interface Props {
  stocks: MaterialStock[]
  calcStocks?: MaterialStock[] | null
  tankLevels: TankLevel[]
  readonly?: boolean
  narrow?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  calcStocks: null,
  readonly: false,
  narrow: false
})

const TANK_COLS: TankCode[] = ['A', 'B', 'WORKING', 'SINGLE']

/** 계산값 — 미리보기 행이 있으면 그것, 없으면 저장된 행 */
function cs (s: MaterialStock): MaterialStock {
  return props.calcStocks?.find(x => x.materialId === s.materialId) ?? s
}

function prevEditable (s: MaterialStock): boolean {
  return !props.readonly && !cs(s).prevStockAuto
}

function usageEditable (s: MaterialStock): boolean {
  return !props.readonly && s.usageSource === 'MANUAL'
}

function tankOf (materialId: number, code: TankCode): TankLevel | undefined {
  return props.tankLevels.find(t => t.materialId === materialId && t.tankCode === code)
}

function hasTank (materialId: number): boolean {
  return props.tankLevels.some(t => t.materialId === materialId)
}

function shareName (s: MaterialStock): string {
  if (!s.tankShareMaterialId) { return '' }
  return props.stocks.find(x => x.materialId === s.tankShareMaterialId)?.materialName ?? ''
}
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/production-log.css';

.name { white-space: nowrap; font-weight: 600; background: #f9fafb; }
.card-alert { border-color: #fcd34d; background: #fffbeb; }
.note { margin-top: 6px; }
</style>
