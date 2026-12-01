<!--
  생산일보(BOARD) 입력 — 규격 줄 + 부직포 상부/하부 + 합계 + 불량 집계

  - log: 화면이 들고 있는 편집용 사본 (입력값을 여기에 바로 쓴다)
  - calc: 서버 계산 미리보기 응답 (없으면 log 의 저장된 계산값을 보여 준다)
  - 계산 공식은 서버(ProductionCalc) 한 곳에만 있다. 화면은 계산하지 않고 받은 값만 보여 준다.
  - 넓은 화면: 종이 양식처럼 넓은 표(표 상자 안에서만 가로 스크롤) / 좁은 화면: 줄마다 카드
-->
<template>
  <div class="board-editor">
    <!-- ───── 넓은 화면: 표 ───── -->
    <div v-if="!narrow" class="pl-table-wrap">
      <table class="pl-table">
        <thead>
          <tr>
            <th rowspan="2">구분</th>
            <th colspan="3">제품규격</th>
            <th rowspan="2" class="g-input">숙성<br>(일)</th>
            <th colspan="6" class="g-input">마더보드·세팅 입력</th>
            <th colspan="5">보드 loss(m)</th>
            <th colspan="3">보드생산수량(매)</th>
            <th rowspan="2">총 생산량<br>(㎡)</th>
            <th rowspan="2">실제<br>생산량(㎡)</th>
            <th rowspan="2">고정로스<br>(㎡)</th>
            <th rowspan="2">불량<br>(㎡)</th>
            <th rowspan="2">불량률</th>
            <th colspan="2" class="g-input">창고</th>
            <th colspan="6" class="g-fabric">부직포 규격</th>
            <th rowspan="2" class="g-fabric">부직포<br>사용량(m)</th>
            <th colspan="4" class="g-fabric">부직포 loss(m)</th>
            <th rowspan="2" class="g-fabric">사용후<br>잔량(m)</th>
            <th rowspan="2" class="g-fabric">다음 롤<br>이월(m)</th>
            <th v-if="!readonly" rowspan="2" />
          </tr>
          <tr>
            <th>품명(종/호)</th>
            <th>길이(mm)</th>
            <th>두께(mm)</th>
            <th class="g-input">마더<br>양품</th>
            <th class="g-input">마더<br>불량</th>
            <th class="g-input">1차컷팅<br>세팅(mm)</th>
            <th class="g-input">실제컷팅<br>세팅(mm)</th>
            <th class="g-input">주입<br>밀도</th>
            <th class="g-input">샘플<br>(m)</th>
            <th>스타트</th>
            <th>중간</th>
            <th>끝</th>
            <th>합계</th>
            <th>loss %</th>
            <th>양품</th>
            <th>불량</th>
            <th>합계</th>
            <th class="g-input">실제양품<br>(매)</th>
            <th class="g-input">차이</th>
            <th class="g-fabric">구분</th>
            <th class="g-fabric">업체</th>
            <th class="g-fabric">폭(mm)</th>
            <th class="g-fabric">Lot</th>
            <th class="g-fabric">현재고(m)</th>
            <th class="g-fabric">다음 롤<br>현재고(m)</th>
            <th class="g-fabric">스타트</th>
            <th class="g-fabric">중간</th>
            <th class="g-fabric">끝</th>
            <th class="g-fabric">합계</th>
          </tr>
        </thead>
        <tbody>
          <template v-if="log.boardItems.length === 0">
            <tr>
              <td :colspan="readonly ? 39 : 40" class="pl-empty">
                {{ readonly ? '입력된 줄이 없습니다.' : '[+ 줄 추가] 로 생산한 규격을 한 줄씩 입력하세요.' }}
              </td>
            </tr>
          </template>
          <template v-for="(item, i) in log.boardItems" :key="i">
            <tr
              v-for="(pos, pi) in POSITIONS"
              :key="`${i}-${pos}`"
              :class="{ 'warn-row': c(i).warehouseWarning }"
            >
              <template v-if="pi === 0">
                <td rowspan="2" class="no">{{ i + 1 }}</td>
                <td rowspan="2" class="w-lg">
                  <select v-model="item.productNameId" class="pl-in text" :disabled="readonly" aria-label="품명">
                    <option :value="null">선택</option>
                    <option v-for="p in nameOptions(item)" :key="p.productNameId!" :value="p.productNameId">
                      {{ p.name }}{{ p.useYn === 'N' ? ' (사용 안 함)' : '' }}
                    </option>
                  </select>
                  <div v-if="!item.productNameId && item.productName" class="pl-muted">{{ item.productName }}</div>
                </td>
                <td rowspan="2" class="w-sm"><ProductionNumInput v-model="item.lengthMm" :readonly="readonly" label="길이" /></td>
                <td rowspan="2" class="w-xs"><ProductionNumInput v-model="item.thicknessMm" :readonly="readonly" label="두께" /></td>
                <td rowspan="2" class="w-xs"><ProductionNumInput v-model="item.agingDays" integer :readonly="readonly" label="숙성기간" /></td>
                <td rowspan="2" class="w-xs"><ProductionNumInput v-model="item.motherGood" integer :readonly="readonly" label="마더 양품" /></td>
                <td rowspan="2" class="w-xs"><ProductionNumInput v-model="item.motherBad" integer :readonly="readonly" label="마더 불량" /></td>
                <td rowspan="2" class="w-sm"><ProductionNumInput v-model="item.firstCutMm" :readonly="readonly" label="1차컷팅" /></td>
                <td rowspan="2" class="w-sm"><ProductionNumInput v-model="item.actualCutMm" :readonly="readonly" label="실제컷팅" /></td>
                <td rowspan="2" class="w-xs"><ProductionNumInput v-model="item.injectionDensity" :readonly="readonly" label="주입밀도" /></td>
                <td rowspan="2" class="w-xs"><ProductionNumInput v-model="item.sampleM" :readonly="readonly" label="샘플" /></td>
                <td rowspan="2" class="w-xs"><ProductionNumInput v-model="item.lossStartM" :readonly="readonly" label="보드 loss 스타트" /></td>
                <td rowspan="2" class="pl-calc">{{ fmtNum(c(i).lossMidM) }}</td>
                <td rowspan="2" class="w-xs"><ProductionNumInput v-model="item.lossEndM" :readonly="readonly" label="보드 loss 끝" /></td>
                <td rowspan="2" class="pl-calc">{{ fmtNum(c(i).lossSumM) }}</td>
                <td rowspan="2" class="pl-calc">{{ fmtRate(c(i).lossRate) }}</td>
                <td rowspan="2" class="pl-calc">
                  {{ fmtNum(c(i).goodQty, 0) }}
                  <div class="pl-muted">커팅 {{ c(i).cutCount ?? '-' }}</div>
                </td>
                <td rowspan="2" class="pl-calc">{{ fmtNum(c(i).badQty, 0) }}</td>
                <td rowspan="2" class="pl-calc">{{ fmtNum(c(i).totalQty, 0) }}</td>
                <td rowspan="2" class="pl-calc">{{ fmtNum(c(i).totalM2) }}</td>
                <td rowspan="2" class="pl-calc strong">{{ fmtNum(c(i).actualM2) }}</td>
                <td rowspan="2" class="pl-calc">{{ fmtNum(c(i).fixedLossM2) }}</td>
                <td rowspan="2" class="pl-calc">{{ fmtNum(c(i).badM2) }}</td>
                <td rowspan="2" class="pl-calc">{{ fmtRate(c(i).badRate) }}</td>
                <td rowspan="2" class="w-sm"><ProductionNumInput v-model="item.actualGoodQty" integer :readonly="readonly" label="창고 실제양품" /></td>
                <td rowspan="2" class="pl-calc">
                  <span v-if="c(i).warehouseWarning" class="pl-badge warn" title="공정 담당자 확인 필요">
                    {{ signed(c(i).warehouseDiff) }}
                  </span>
                  <span v-else>{{ c(i).warehouseDiff === null || c(i).warehouseDiff === undefined ? '-' : '0' }}</span>
                </td>
              </template>
              <!-- 부직포 (행마다 상부/하부) -->
              <td class="pos">{{ pos === 'TOP' ? '상부' : '하부' }}</td>
              <td class="w-md"><input v-model="fab(item, pos).vendor" class="pl-in text" :readonly="readonly" aria-label="부직포 업체"></td>
              <td class="w-sm"><ProductionNumInput v-model="fab(item, pos).widthMm" :readonly="readonly" label="부직포 폭" /></td>
              <td class="w-md"><input v-model="fab(item, pos).lotNo" class="pl-in text" :readonly="readonly" aria-label="부직포 Lot"></td>
              <td class="w-sm"><ProductionNumInput v-model="fab(item, pos).stockLengthM" :readonly="readonly" label="부직포 현재고" /></td>
              <td class="w-sm"><ProductionNumInput v-model="fab(item, pos).nextRollStockM" :readonly="readonly" label="다음 롤 현재고" /></td>
              <td class="pl-calc">{{ fmtNum(cf(i, pos).usageM) }}</td>
              <td class="w-xs">
                <ProductionNumInput
                  :model-value="fab(item, pos).lossStartM"
                  :readonly="readonly"
                  label="부직포 loss 스타트"
                  @update:model-value="v => setFabricLoss(item, pos, 'lossStartM', v)"
                />
              </td>
              <td class="pl-calc">{{ fmtNum(cf(i, pos).lossMidM) }}</td>
              <td class="w-xs">
                <ProductionNumInput
                  :model-value="fab(item, pos).lossEndM"
                  :readonly="readonly"
                  label="부직포 loss 끝"
                  @update:model-value="v => setFabricLoss(item, pos, 'lossEndM', v)"
                />
              </td>
              <td class="pl-calc">{{ fmtNum(cf(i, pos).lossSumM) }}</td>
              <td class="pl-calc" :class="{ neg: isNeg(cf(i, pos).remainM) }">{{ fmtNum(cf(i, pos).remainM) }}</td>
              <td class="pl-calc">{{ fmtNum(cf(i, pos).carryOverM) }}</td>
              <td v-if="!readonly && pi === 0" rowspan="2" class="text-center">
                <button type="button" class="pl-icon-btn" :aria-label="`${i + 1}번 줄 삭제`" @click="removeLine(i)">
                  <i class="fas fa-trash-alt" />
                </button>
              </td>
            </tr>
          </template>
        </tbody>
        <tfoot v-if="log.boardItems.length > 0 && totals">
          <tr>
            <td colspan="11" class="text-center">합계</td>
            <td>{{ fmtNum(totals.lossStartM) }}</td>
            <td>{{ fmtNum(totals.lossMidM) }}</td>
            <td>{{ fmtNum(totals.lossEndM) }}</td>
            <td>{{ fmtNum(totals.lossSumM) }}</td>
            <td />
            <td>{{ fmtNum(totals.goodQty, 0) }}</td>
            <td>{{ fmtNum(totals.badQty, 0) }}</td>
            <td>{{ fmtNum(totals.totalQty, 0) }}</td>
            <td>{{ fmtNum(totals.totalM2) }}</td>
            <td>{{ fmtNum(totals.actualM2) }}</td>
            <td>{{ fmtNum(totals.fixedLossM2) }}</td>
            <td>{{ fmtNum(totals.badM2) }}</td>
            <td>{{ fmtRate(totals.badRate) }}</td>
            <td colspan="8" />
            <td>{{ fmtNum(totals.fabricUsageM) }}</td>
            <td>{{ fmtNum(totals.fabricLossStartM) }}</td>
            <td>{{ fmtNum(totals.fabricLossMidM) }}</td>
            <td>{{ fmtNum(totals.fabricLossEndM) }}</td>
            <td>{{ fmtNum(totals.fabricLossSumM) }}</td>
            <td colspan="2" />
            <td v-if="!readonly" />
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- ───── 좁은 화면: 줄마다 카드 ───── -->
    <div v-else>
      <div v-if="log.boardItems.length === 0" class="pl-empty">
        {{ readonly ? '입력된 줄이 없습니다.' : '[+ 줄 추가] 로 생산한 규격을 한 줄씩 입력하세요.' }}
      </div>
      <div
        v-for="(item, i) in log.boardItems"
        :key="i"
        class="pl-card"
        :class="{ 'card-warn': c(i).warehouseWarning }"
      >
        <div class="pl-card-head">
          <span>줄 {{ i + 1 }} · {{ productLabel(item) }}</span>
          <button v-if="!readonly" type="button" class="pl-icon-btn" :aria-label="`${i + 1}번 줄 삭제`" @click="removeLine(i)">
            <i class="fas fa-trash-alt" />
          </button>
        </div>
        <div v-if="c(i).warehouseWarning" class="pl-badge warn card-warn-badge">
          <i class="fas fa-exclamation-triangle" /> 창고수량 차이 {{ signed(c(i).warehouseDiff) }}매 · 공정 담당자 확인 필요
        </div>
        <div class="pl-grid">
          <label class="pl-field full">
            <span>품명(종/호)</span>
            <select v-model="item.productNameId" class="pl-in text" :disabled="readonly">
              <option :value="null">선택</option>
              <option v-for="p in nameOptions(item)" :key="p.productNameId!" :value="p.productNameId">
                {{ p.name }}{{ p.useYn === 'N' ? ' (사용 안 함)' : '' }}
              </option>
            </select>
          </label>
          <label v-for="f in CARD_INPUTS" :key="f.key" class="pl-field">
            <span>{{ f.label }}</span>
            <ProductionNumInput v-model="(item as any)[f.key]" :integer="f.integer" :readonly="readonly" :label="f.label" />
          </label>
        </div>
        <div class="pl-sub">
          <div class="pl-sub-title calc-title">계산</div>
          <div class="pl-grid">
            <div class="pl-field"><span>커팅수</span><div class="pl-calc-box">{{ c(i).cutCount ?? '-' }}</div></div>
            <div class="pl-field"><span>양품(매)</span><div class="pl-calc-box">{{ fmtNum(c(i).goodQty, 0) }}</div></div>
            <div class="pl-field"><span>불량(매)</span><div class="pl-calc-box">{{ fmtNum(c(i).badQty, 0) }}</div></div>
            <div class="pl-field"><span>loss 합계(m) / %</span><div class="pl-calc-box">{{ fmtNum(c(i).lossSumM) }} / {{ fmtRate(c(i).lossRate) }}</div></div>
            <div class="pl-field"><span>총 생산량(㎡)</span><div class="pl-calc-box">{{ fmtNum(c(i).totalM2) }}</div></div>
            <div class="pl-field"><span>실제 생산량(㎡)</span><div class="pl-calc-box"><b>{{ fmtNum(c(i).actualM2) }}</b></div></div>
            <div class="pl-field"><span>불량(㎡) / 불량률</span><div class="pl-calc-box">{{ fmtNum(c(i).badM2) }} / {{ fmtRate(c(i).badRate) }}</div></div>
            <div class="pl-field"><span>고정로스(㎡)</span><div class="pl-calc-box">{{ fmtNum(c(i).fixedLossM2) }}</div></div>
          </div>
        </div>
        <div v-for="pos in POSITIONS" :key="pos" class="pl-sub">
          <div class="pl-sub-title">부직포 {{ pos === 'TOP' ? '상부' : '하부' }}</div>
          <div class="pl-grid">
            <label class="pl-field"><span>업체</span><input v-model="fab(item, pos).vendor" class="pl-in text" :readonly="readonly"></label>
            <label class="pl-field"><span>폭(mm)</span><ProductionNumInput v-model="fab(item, pos).widthMm" :readonly="readonly" label="폭" /></label>
            <label class="pl-field"><span>Lot</span><input v-model="fab(item, pos).lotNo" class="pl-in text" :readonly="readonly"></label>
            <label class="pl-field"><span>현재고(m)</span><ProductionNumInput v-model="fab(item, pos).stockLengthM" :readonly="readonly" label="현재고" /></label>
            <label class="pl-field"><span>loss 스타트(m)</span>
              <ProductionNumInput :model-value="fab(item, pos).lossStartM" :readonly="readonly" label="loss 스타트" @update:model-value="v => setFabricLoss(item, pos, 'lossStartM', v)" />
            </label>
            <label class="pl-field"><span>loss 끝(m)</span>
              <ProductionNumInput :model-value="fab(item, pos).lossEndM" :readonly="readonly" label="loss 끝" @update:model-value="v => setFabricLoss(item, pos, 'lossEndM', v)" />
            </label>
            <label class="pl-field"><span>다음 롤 현재고(m)</span><ProductionNumInput v-model="fab(item, pos).nextRollStockM" :readonly="readonly" label="다음 롤 현재고" /></label>
            <div class="pl-field"><span>사용량(m)</span><div class="pl-calc-box">{{ fmtNum(cf(i, pos).usageM) }}</div></div>
            <div class="pl-field"><span>잔량 / 이월(m)</span>
              <div class="pl-calc-box" :class="{ neg: isNeg(cf(i, pos).remainM) }">{{ fmtNum(cf(i, pos).remainM) }} / {{ fmtNum(cf(i, pos).carryOverM) }}</div>
            </div>
          </div>
        </div>
      </div>
      <div v-if="log.boardItems.length > 0 && totals" class="pl-card totals-card">
        <div class="pl-card-head">합계</div>
        <div class="pl-grid">
          <div class="pl-field"><span>양품 / 불량(매)</span><div class="pl-calc-box">{{ fmtNum(totals.goodQty, 0) }} / {{ fmtNum(totals.badQty, 0) }}</div></div>
          <div class="pl-field"><span>총 생산량(㎡)</span><div class="pl-calc-box">{{ fmtNum(totals.totalM2) }}</div></div>
          <div class="pl-field"><span>실제 생산량(㎡)</span><div class="pl-calc-box">{{ fmtNum(totals.actualM2) }}</div></div>
          <div class="pl-field"><span>불량(㎡) / 불량률</span><div class="pl-calc-box">{{ fmtNum(totals.badM2) }} / {{ fmtRate(totals.badRate) }}</div></div>
          <div class="pl-field"><span>부직포 사용량(m)</span><div class="pl-calc-box">{{ fmtNum(totals.fabricUsageM) }}</div></div>
          <div class="pl-field"><span>고정로스(㎡)</span><div class="pl-calc-box">{{ fmtNum(totals.fixedLossM2) }}</div></div>
        </div>
      </div>
    </div>

    <div v-if="!readonly" class="add-row">
      <button type="button" class="pl-btn" @click="addLine">
        <i class="fas fa-plus" /> 줄 추가
      </button>
      <span class="pl-muted">하부 부직포 loss 는 비어 있으면 상부 값을 그대로 따라갑니다(양식과 같음). 다르면 직접 고치세요.</span>
    </div>

    <!-- 불량 집계 (당일·금주·당월) -->
    <div class="defect-summary">
      <div class="pl-section-title">불량 집계 <span class="pl-muted">저장된 생산일보 기준 · 금주는 월요일부터</span></div>
      <div class="pl-table-wrap">
        <table class="pl-table defect-table">
          <thead>
            <tr>
              <th />
              <th>당일</th>
              <th>금주</th>
              <th>당월</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="no">불량(㎡)</td>
              <td class="pl-calc">{{ fmtNum(ds?.day?.badM2) }}</td>
              <td class="pl-calc">{{ fmtNum(ds?.week?.badM2) }}</td>
              <td class="pl-calc">{{ fmtNum(ds?.month?.badM2) }}</td>
            </tr>
            <tr>
              <td class="no">불량(%)</td>
              <td class="pl-calc">{{ fmtRate(ds?.day?.badRate) }}</td>
              <td class="pl-calc">{{ fmtRate(ds?.week?.badRate) }}</td>
              <td class="pl-calc">{{ fmtRate(ds?.month?.badRate) }}</td>
            </tr>
            <tr>
              <td class="no">불량(금액)</td>
              <td class="pl-calc">{{ fmtWon(ds?.day?.badAmount) }}</td>
              <td class="pl-calc">{{ fmtWon(ds?.week?.badAmount) }}</td>
              <td class="pl-calc">{{ fmtWon(ds?.month?.badAmount) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="hasUnpriced" class="pl-muted unpriced">
        <i class="fas fa-info-circle" /> 단가표에 없는 품명·두께의 불량은 금액에서 빠졌습니다. [설정 › 불량 단가표]를 확인하세요.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ProductionNumInput from './ProductionNumInput.vue'
import { fmtNum, fmtRate, fmtWon } from '~/services/production-log.service'
import type { BoardFabric, BoardItem, DefectSummary, ProductionLog, ProductName } from '~/services/production-log.service'

interface Props {
  log: ProductionLog
  calc?: ProductionLog | null
  defectSummary?: DefectSummary | null
  productNames?: ProductName[]
  readonly?: boolean
  narrow?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  calc: null,
  defectSummary: null,
  productNames: () => [],
  readonly: false,
  narrow: false
})

type Pos = 'TOP' | 'BOTTOM'
const POSITIONS: Pos[] = ['TOP', 'BOTTOM']

const CARD_INPUTS: { key: keyof BoardItem, label: string, integer?: boolean }[] = [
  { key: 'lengthMm', label: '길이(mm)' },
  { key: 'thicknessMm', label: '두께(mm)' },
  { key: 'agingDays', label: '숙성기간(일)', integer: true },
  { key: 'motherGood', label: '마더 양품', integer: true },
  { key: 'motherBad', label: '마더 불량', integer: true },
  { key: 'firstCutMm', label: '1차컷팅 세팅(mm)' },
  { key: 'actualCutMm', label: '실제컷팅 세팅(mm)' },
  { key: 'injectionDensity', label: '주입밀도' },
  { key: 'sampleM', label: '샘플(m)' },
  { key: 'lossStartM', label: '보드 loss 스타트(m)' },
  { key: 'lossEndM', label: '보드 loss 끝(m)' },
  { key: 'actualGoodQty', label: '창고 실제양품(매)', integer: true }
]

/** 계산값 — 미리보기가 있으면 그 줄, 없으면 저장된 값 */
function c (i: number): BoardItem {
  return props.calc?.boardItems?.[i] ?? props.log.boardItems[i]
}

const EMPTY_FABRIC = (position: Pos): BoardFabric => ({
  position, vendor: null, widthMm: null, lotNo: null, stockLengthM: null, nextRollStockM: null, lossStartM: null, lossEndM: null
})

/** 편집용 부직포 행 — 화면이 불러올 때 상부·하부를 항상 만들어 둔다 */
function fab (item: BoardItem, pos: Pos): BoardFabric {
  let f = item.fabrics.find(x => x.position === pos)
  if (!f) {
    f = EMPTY_FABRIC(pos)
    item.fabrics.push(f)
  }
  return f
}

function cf (i: number, pos: Pos): BoardFabric {
  const fromCalc = props.calc?.boardItems?.[i]?.fabrics?.find(x => x.position === pos)
  return fromCalc ?? props.log.boardItems[i]?.fabrics?.find(x => x.position === pos) ?? EMPTY_FABRIC(pos)
}

/**
 * 부직포 loss 입력 — 양식은 하부가 상부 값을 따라간다.
 * 상부를 고칠 때 하부가 비어 있거나 상부와 같은 값이었으면 하부도 같이 바꾼다.
 */
function setFabricLoss (item: BoardItem, pos: Pos, field: 'lossStartM' | 'lossEndM', v: number | null) {
  const target = fab(item, pos)
  const prev = target[field]
  target[field] = v
  if (pos === 'TOP') {
    const bottom = fab(item, 'BOTTOM')
    if (bottom[field] === null || bottom[field] === undefined || bottom[field] === prev) {
      bottom[field] = v
    }
  }
}

const totals = computed(() => props.calc?.boardTotals ?? props.log.boardTotals ?? null)
const ds = computed(() => props.defectSummary)
const hasUnpriced = computed(() => {
  const d = ds.value
  return [d?.day, d?.week, d?.month].some(r => Number(r?.unpricedBadM2 || 0) > 0)
})

function nameOptions (item: BoardItem): ProductName[] {
  return props.productNames.filter(p => p.useYn === 'Y' || p.productNameId === item.productNameId)
}

function productLabel (item: BoardItem): string {
  const n = props.productNames.find(p => p.productNameId === item.productNameId)?.name ?? item.productName ?? '품명 미선택'
  const len = item.lengthMm !== null && item.lengthMm !== undefined ? ` · 길이 ${item.lengthMm}` : ''
  const th = item.thicknessMm !== null && item.thicknessMm !== undefined ? ` · 두께 ${item.thicknessMm}` : ''
  return `${n}${len}${th}`
}

function signed (v: number | null | undefined): string {
  if (v === null || v === undefined) { return '-' }
  return v > 0 ? `+${v}` : String(v)
}

function isNeg (v: number | null | undefined): boolean {
  return v !== null && v !== undefined && Number(v) < 0
}

function addLine () {
  // 바로 위 줄의 규격·세팅은 그대로 이어받는다 (같은 규격 연속 생산이 많음)
  const last = props.log.boardItems[props.log.boardItems.length - 1]
  props.log.boardItems.push({
    productNameId: last?.productNameId ?? null,
    lengthMm: last?.lengthMm ?? null,
    thicknessMm: last?.thicknessMm ?? null,
    agingDays: last?.agingDays ?? null,
    lossStartM: null,
    lossEndM: null,
    sampleM: null,
    motherGood: null,
    motherBad: null,
    firstCutMm: last?.firstCutMm ?? null,
    actualCutMm: last?.actualCutMm ?? null,
    injectionDensity: null,
    actualGoodQty: null,
    fabrics: [EMPTY_FABRIC('TOP'), EMPTY_FABRIC('BOTTOM')]
  })
}

function removeLine (i: number) {
  props.log.boardItems.splice(i, 1)
}
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/production-log.css';

.board-editor { min-width: 0; }
.add-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin: 10px 0 4px;
}
.neg { color: #b91c1c; font-weight: 700; }
.card-warn { border-color: #fca5a5; }
.card-warn-badge { margin-bottom: 8px; white-space: normal; }
.pl-field.full { grid-column: 1 / -1; }
.calc-title { color: #4b5563; }
.totals-card { background: #fffbeb; }
.defect-summary { margin-top: 16px; }
.defect-table { min-width: 360px; }
.defect-table th { background: #fde68a; }
.unpriced { margin-top: 6px; }
</style>
