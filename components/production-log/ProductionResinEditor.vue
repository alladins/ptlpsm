<!--
  원액투입현황(RESIN) 입력 — 회차 줄 + 합계 + 원액 사용 내역(원료 재고표·탱크)

  - log: 편집용 사본 / calc: 서버 계산 미리보기 (없으면 저장된 계산값)
  - 한 번에 여러 규격을 돌렸으면 [회차 배분 도우미]로 시간·원료를 수량 비율로 나눠 줄을 만든다.
-->
<template>
  <div class="resin-editor">
    <!-- ───── 넓은 화면 ───── -->
    <div v-if="!narrow" class="pl-table-wrap">
      <table class="pl-table">
        <thead>
          <tr>
            <th rowspan="2">구분</th>
            <th rowspan="2">날짜</th>
            <th colspan="2">생산시간</th>
            <th rowspan="2">가동<br>(min)</th>
            <th rowspan="2">품명(종/호)</th>
            <th colspan="3">규격(mm)</th>
            <th rowspan="2">코드</th>
            <th colspan="3">주입밀도</th>
            <th colspan="3">라인스피드(m/min)</th>
            <th colspan="3">생산량(매)</th>
            <th colspan="8" class="g-resin">원액(wet part)</th>
            <th colspan="2">워킹탱크 온도(℃)</th>
            <th colspan="4">발포실 온도(℃)</th>
            <th rowspan="2">생산<br>구분</th>
            <th rowspan="2">Lot No</th>
            <th v-if="!readonly" rowspan="2" />
          </tr>
          <tr>
            <th>시작</th>
            <th>종료</th>
            <th>폭</th>
            <th>길이</th>
            <th>두께</th>
            <th>관리기준</th>
            <th>실적</th>
            <th>달성률</th>
            <th>관리기준</th>
            <th>실적</th>
            <th>달성률</th>
            <th>양품</th>
            <th>불량</th>
            <th>총수량</th>
            <th class="g-resin">MDI(kg)</th>
            <th class="g-resin">폴리올(kg)</th>
            <th class="g-resin">촉매1(kg)</th>
            <th class="g-resin">촉매2(kg)</th>
            <th class="g-resin">펜탄(kg)</th>
            <th class="g-resin">질소(bar)</th>
            <th class="g-resin">물(kg)</th>
            <th class="g-resin">합계(kg)</th>
            <th>MDI</th>
            <th>폴리올</th>
            <th>Laydown</th>
            <th>더블벨트</th>
            <th>MDI</th>
            <th>폴리올</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="log.resinRuns.length === 0">
            <td :colspan="readonly ? 35 : 36" class="pl-empty">
              {{ readonly ? '입력된 회차가 없습니다.' : '[+ 회차 추가] 또는 [회차 배분 도우미]로 회차를 입력하세요.' }}
            </td>
          </tr>
          <tr v-for="(r, i) in log.resinRuns" :key="i">
            <td class="no">{{ i + 1 }}</td>
            <td class="w-lg"><input v-model="r.runDate" type="date" class="pl-in text" :readonly="readonly" aria-label="날짜"></td>
            <td class="w-md"><input v-model="r.startTime" type="time" class="pl-in text" :readonly="readonly" aria-label="시작"></td>
            <td class="w-md"><input v-model="r.endTime" type="time" class="pl-in text" :readonly="readonly" aria-label="종료"></td>
            <td class="pl-calc">{{ fmtNum(c(i).runMinutes, 0) }}</td>
            <td class="w-lg">
              <select v-model="r.productNameId" class="pl-in text" :disabled="readonly" aria-label="품명">
                <option :value="null">선택</option>
                <option v-for="p in nameOptions(r.productNameId)" :key="p.productNameId!" :value="p.productNameId">
                  {{ p.name }}{{ p.useYn === 'N' ? ' (사용 안 함)' : '' }}
                </option>
              </select>
            </td>
            <td class="w-sm"><ProductionNumInput v-model="r.widthMm" :readonly="readonly" label="폭" /></td>
            <td class="w-sm"><ProductionNumInput v-model="r.lengthMm" :readonly="readonly" label="길이" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.thicknessMm" :readonly="readonly" label="두께" /></td>
            <td class="w-sm"><input v-model="r.code" class="pl-in text" :readonly="readonly" aria-label="코드"></td>
            <td class="w-xs"><ProductionNumInput v-model="r.densityStd" :readonly="readonly" label="주입밀도 관리기준" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.densityActual" :readonly="readonly" label="주입밀도 실적" /></td>
            <td class="pl-calc">{{ fmtRate(c(i).densityRate) }}</td>
            <td class="w-xs"><ProductionNumInput v-model="r.speedStd" :readonly="readonly" label="라인스피드 관리기준" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.speedActual" :readonly="readonly" label="라인스피드 실적" /></td>
            <td class="pl-calc">{{ fmtRate(c(i).speedRate) }}</td>
            <td class="w-xs"><ProductionNumInput v-model="r.goodQty" integer :readonly="readonly" label="양품" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.badQty" integer :readonly="readonly" label="불량" /></td>
            <td class="pl-calc">{{ fmtNum(c(i).totalQty, 0) }}</td>
            <td class="w-sm"><ProductionNumInput v-model="r.mdiKg" :readonly="readonly" label="MDI" /></td>
            <td class="w-sm"><ProductionNumInput v-model="r.polyolKg" :readonly="readonly" label="폴리올" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.cat1Kg" :readonly="readonly" label="촉매1" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.cat2Kg" :readonly="readonly" label="촉매2" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.pentaneKg" :readonly="readonly" label="펜탄" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.nitrogenBar" :readonly="readonly" label="질소" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.waterKg" :readonly="readonly" label="물" /></td>
            <td class="pl-calc strong">{{ fmtNum(c(i).totalKg, 3) }}</td>
            <td class="w-xs"><ProductionNumInput v-model="r.tankTempMdi" allow-negative :readonly="readonly" label="워킹탱크 MDI 온도" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.tankTempPol" allow-negative :readonly="readonly" label="워킹탱크 폴리올 온도" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.roomTempLaydown" allow-negative :readonly="readonly" label="Laydown 온도" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.roomTempBelt" allow-negative :readonly="readonly" label="더블벨트 온도" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.roomTempMdi" allow-negative :readonly="readonly" label="발포실 MDI 온도" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.roomTempPol" allow-negative :readonly="readonly" label="발포실 폴리올 온도" /></td>
            <td class="w-sm">
              <select v-model="r.runType" class="pl-in text" :disabled="readonly" aria-label="생산구분">
                <option :value="null">-</option>
                <option value="MASS">양산</option>
                <option value="TEST">테스트</option>
              </select>
            </td>
            <td class="w-md"><input v-model="r.lotNo" class="pl-in text" :readonly="readonly" aria-label="Lot No"></td>
            <td v-if="!readonly" class="text-center">
              <button type="button" class="pl-icon-btn" :aria-label="`${i + 1}번 회차 삭제`" @click="removeRun(i)">
                <i class="fas fa-trash-alt" />
              </button>
            </td>
          </tr>
        </tbody>
        <tfoot v-if="log.resinRuns.length > 0 && totals">
          <tr>
            <td colspan="4" class="text-center">합계</td>
            <td>{{ fmtNum(totals.runMinutes, 0) }}</td>
            <td colspan="11" />
            <td>{{ fmtNum(totals.goodQty, 0) }}</td>
            <td>{{ fmtNum(totals.badQty, 0) }}</td>
            <td>{{ fmtNum(totals.totalQty, 0) }}</td>
            <td>{{ fmtNum(totals.mdiKg, 3) }}</td>
            <td>{{ fmtNum(totals.polyolKg, 3) }}</td>
            <td>{{ fmtNum(totals.cat1Kg, 3) }}</td>
            <td>{{ fmtNum(totals.cat2Kg, 3) }}</td>
            <td>{{ fmtNum(totals.pentaneKg, 3) }}</td>
            <td />
            <td>{{ fmtNum(totals.waterKg, 3) }}</td>
            <td>{{ fmtNum(totals.totalKg, 3) }}</td>
            <td :colspan="readonly ? 8 : 9" />
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- ───── 좁은 화면: 회차마다 카드 ───── -->
    <div v-else>
      <div v-if="log.resinRuns.length === 0" class="pl-empty">
        {{ readonly ? '입력된 회차가 없습니다.' : '[+ 회차 추가] 또는 [회차 배분 도우미]로 회차를 입력하세요.' }}
      </div>
      <div v-for="(r, i) in log.resinRuns" :key="i" class="pl-card">
        <div class="pl-card-head">
          <span>회차 {{ i + 1 }} · {{ nameOf(r.productNameId, r.productName) }}</span>
          <button v-if="!readonly" type="button" class="pl-icon-btn" :aria-label="`${i + 1}번 회차 삭제`" @click="removeRun(i)">
            <i class="fas fa-trash-alt" />
          </button>
        </div>
        <div class="pl-grid">
          <label class="pl-field"><span>날짜</span><input v-model="r.runDate" type="date" class="pl-in text" :readonly="readonly"></label>
          <label class="pl-field">
            <span>품명(종/호)</span>
            <select v-model="r.productNameId" class="pl-in text" :disabled="readonly">
              <option :value="null">선택</option>
              <option v-for="p in nameOptions(r.productNameId)" :key="p.productNameId!" :value="p.productNameId">{{ p.name }}</option>
            </select>
          </label>
          <label class="pl-field"><span>시작</span><input v-model="r.startTime" type="time" class="pl-in text" :readonly="readonly"></label>
          <label class="pl-field"><span>종료</span><input v-model="r.endTime" type="time" class="pl-in text" :readonly="readonly"></label>
          <label class="pl-field"><span>코드</span><input v-model="r.code" class="pl-in text" :readonly="readonly"></label>
          <label class="pl-field">
            <span>생산구분</span>
            <select v-model="r.runType" class="pl-in text" :disabled="readonly">
              <option :value="null">-</option>
              <option value="MASS">양산</option>
              <option value="TEST">테스트</option>
            </select>
          </label>
          <label v-for="f in CARD_INPUTS" :key="f.key" class="pl-field">
            <span>{{ f.label }}</span>
            <ProductionNumInput v-model="(r as any)[f.key]" :integer="f.integer" :allow-negative="f.neg" :readonly="readonly" :label="f.label" />
          </label>
          <label class="pl-field"><span>Lot No</span><input v-model="r.lotNo" class="pl-in text" :readonly="readonly"></label>
        </div>
        <div class="pl-sub">
          <div class="pl-grid">
            <div class="pl-field"><span>가동시간(min)</span><div class="pl-calc-box">{{ fmtNum(c(i).runMinutes, 0) }}</div></div>
            <div class="pl-field"><span>총수량(매)</span><div class="pl-calc-box">{{ fmtNum(c(i).totalQty, 0) }}</div></div>
            <div class="pl-field"><span>원액 합계(kg)</span><div class="pl-calc-box"><b>{{ fmtNum(c(i).totalKg, 3) }}</b></div></div>
            <div class="pl-field"><span>밀도 / 스피드 달성률</span><div class="pl-calc-box">{{ fmtRate(c(i).densityRate) }} / {{ fmtRate(c(i).speedRate) }}</div></div>
          </div>
        </div>
      </div>
      <div v-if="log.resinRuns.length > 0 && totals" class="pl-card totals-card">
        <div class="pl-card-head">합계</div>
        <div class="pl-grid">
          <div class="pl-field"><span>가동시간(min)</span><div class="pl-calc-box">{{ fmtNum(totals.runMinutes, 0) }}</div></div>
          <div class="pl-field"><span>양품 / 불량(매)</span><div class="pl-calc-box">{{ fmtNum(totals.goodQty, 0) }} / {{ fmtNum(totals.badQty, 0) }}</div></div>
          <div class="pl-field"><span>MDI / 폴리올(kg)</span><div class="pl-calc-box">{{ fmtNum(totals.mdiKg, 3) }} / {{ fmtNum(totals.polyolKg, 3) }}</div></div>
          <div class="pl-field"><span>원액 합계(kg)</span><div class="pl-calc-box">{{ fmtNum(totals.totalKg, 3) }}</div></div>
        </div>
      </div>
    </div>

    <div v-if="!readonly" class="add-row">
      <button type="button" class="pl-btn" @click="addRun">
        <i class="fas fa-plus" /> 회차 추가
      </button>
      <button type="button" class="pl-btn" @click="emit('open-split')">
        <i class="fas fa-divide" /> 회차 배분 도우미
      </button>
      <span class="pl-muted">한 번에 여러 규격을 돌렸으면 도우미로 시간·원료를 수량 비율로 나눠 회차를 만듭니다.</span>
    </div>

    <div class="stock-block">
      <div class="pl-section-title">원액 사용 내역</div>
      <ProductionMaterialStockTable
        :stocks="log.materialStocks"
        :calc-stocks="calc?.materialStocks ?? null"
        :tank-levels="log.tankLevels"
        :readonly="readonly"
        :narrow="narrow"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ProductionNumInput from './ProductionNumInput.vue'
import ProductionMaterialStockTable from './ProductionMaterialStockTable.vue'
import { fmtNum, fmtRate } from '~/services/production-log.service'
import type { ProductionLog, ProductName, ResinRun } from '~/services/production-log.service'

interface Props {
  log: ProductionLog
  calc?: ProductionLog | null
  productNames?: ProductName[]
  readonly?: boolean
  narrow?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  calc: null,
  productNames: () => [],
  readonly: false,
  narrow: false
})

const emit = defineEmits<{ 'open-split': [] }>()

const CARD_INPUTS: { key: keyof ResinRun, label: string, integer?: boolean, neg?: boolean }[] = [
  { key: 'widthMm', label: '폭(mm)' },
  { key: 'lengthMm', label: '길이(mm)' },
  { key: 'thicknessMm', label: '두께(mm)' },
  { key: 'densityStd', label: '주입밀도 관리기준' },
  { key: 'densityActual', label: '주입밀도 실적' },
  { key: 'speedStd', label: '라인스피드 관리기준' },
  { key: 'speedActual', label: '라인스피드 실적' },
  { key: 'goodQty', label: '양품(매)', integer: true },
  { key: 'badQty', label: '불량(매)', integer: true },
  { key: 'mdiKg', label: 'MDI(kg)' },
  { key: 'polyolKg', label: '폴리올(kg)' },
  { key: 'cat1Kg', label: '촉매1(kg)' },
  { key: 'cat2Kg', label: '촉매2(kg)' },
  { key: 'pentaneKg', label: '펜탄(kg)' },
  { key: 'nitrogenBar', label: '질소(bar)' },
  { key: 'waterKg', label: '물(kg)' },
  { key: 'tankTempMdi', label: '워킹탱크 MDI(℃)', neg: true },
  { key: 'tankTempPol', label: '워킹탱크 폴리올(℃)', neg: true },
  { key: 'roomTempLaydown', label: '발포실 Laydown(℃)', neg: true },
  { key: 'roomTempBelt', label: '발포실 더블벨트(℃)', neg: true },
  { key: 'roomTempMdi', label: '발포실 MDI(℃)', neg: true },
  { key: 'roomTempPol', label: '발포실 폴리올(℃)', neg: true }
]

function c (i: number): ResinRun {
  return props.calc?.resinRuns?.[i] ?? props.log.resinRuns[i]
}

const totals = computed(() => props.calc?.resinTotals ?? props.log.resinTotals ?? null)

function nameOptions (selectedId: number | null): ProductName[] {
  return props.productNames.filter(p => p.useYn === 'Y' || p.productNameId === selectedId)
}

function nameOf (id: number | null, fallback?: string | null): string {
  return props.productNames.find(p => p.productNameId === id)?.name ?? fallback ?? '품명 미선택'
}

function addRun () {
  // 바로 위 회차의 규격·관리기준·종료 시각을 이어받는다
  const last = props.log.resinRuns[props.log.resinRuns.length - 1]
  props.log.resinRuns.push(newRun(last))
}

function newRun (last?: ResinRun): ResinRun {
  return {
    runDate: last?.runDate ?? props.log.productionDate,
    startTime: last?.endTime ?? null,
    endTime: null,
    productNameId: last?.productNameId ?? null,
    widthMm: last?.widthMm ?? null,
    lengthMm: last?.lengthMm ?? null,
    thicknessMm: last?.thicknessMm ?? null,
    code: last?.code ?? null,
    densityStd: last?.densityStd ?? null,
    densityActual: null,
    speedStd: last?.speedStd ?? null,
    speedActual: null,
    goodQty: null,
    badQty: null,
    mdiKg: null,
    polyolKg: null,
    cat1Kg: null,
    cat2Kg: null,
    pentaneKg: null,
    nitrogenBar: null,
    waterKg: null,
    tankTempMdi: null,
    tankTempPol: null,
    roomTempLaydown: null,
    roomTempBelt: null,
    roomTempMdi: null,
    roomTempPol: null,
    runType: last?.runType ?? 'MASS',
    lotNo: null
  }
}

function removeRun (i: number) {
  props.log.resinRuns.splice(i, 1)
}
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/production-log.css';

.resin-editor { min-width: 0; }
.add-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: 10px 0 4px;
}
.totals-card { background: #fffbeb; }
.stock-block { margin-top: 18px; }
</style>
