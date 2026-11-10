<template>
  <div class="contract-profit">
    <PageHeader
      title="계약별 수익 현황"
      icon="chart"
      icon-color="green"
      description="납품완료 계약마다 출하 금액에서 원가·운임·수수료·비용을 빼 이익과 이익률을 계산하고, 수금 여부를 함께 보여 줍니다."
    />

    <GuideNotice summary="공급가(출하 금액 ÷ 1.1)에서 원가·운임·수수료·비용을 뺀 것이 이익입니다. 돈을 받았는지는 «수금» 열에 따로 표시합니다." tone="info">
      <ul class="guide-list">
        <li><b>대상</b>: 납품완료 계약만 봅니다.</li>
        <li><b>출하 금액</b>: 그 계약 출하 품목 금액의 합(부가세 포함). 이익 계산의 기준입니다.</li>
        <li><b>원가</b>: 그 계약 출하분의 출고 원가(수익배분 대시보드와 같은 계산). 원가가 0원인 리드파워 자체 재고는 0원으로 봅니다.</li>
        <li><b>운임</b>: 출하별 운송비(리드파워 부담 + 제조사에 지급).</li>
        <li><b>영업·리드파워·인증관리·유지보수</b>: 출하 금액(부가세 포함) × 커미션율 설정 비율. 비율 구간(50억 등)도 부가세 포함 매출로 정합니다(마지막 출하일이 속한 정산기간). 리드파워 수수료를 주지 않은 계약은 상세에서 «미지급» 으로 바꾸면 그 금액은 빼지 않고 이익에 남습니다.</li>
        <li><b>선금보증·하자보증·기타비용</b>: 시스템에 없는 비용이라 계약 상세에서 직접 입력합니다.</li>
        <li><b>수금</b>: 선금 지급액 + 기성·잔금 «지급완료» 실수령액을 계약금액(고객에게 청구하는 금액)과 비교해 수금완료 · 일부 수금 · 미수금으로 표시합니다(납품관리 › 기성청구 화면의 수금 기록과 같습니다). 이익 계산에는 쓰지 않습니다.</li>
        <li><b>확인 필요</b>: 출하 금액이 계약금액과 1% 이상 다르거나, 계약금액보다 많이 받은 계약입니다. 몇만 원 차이는 단가 끝자리·할인 때문이라 표시하지 않습니다.</li>
      </ul>
    </GuideNotice>

    <!-- 필터 -->
    <div class="search-section">
      <div class="filter-row">
        <div class="filter-group">
          <label>마지막 출하일</label>
          <div class="date-range">
            <input v-model="fromDate" type="date" class="form-input">
            <span>~</span>
            <input v-model="toDate" type="date" class="form-input">
          </div>
        </div>
        <div class="filter-group grow">
          <label>검색</label>
          <input
            v-model="keyword"
            type="text"
            class="form-input"
            placeholder="납품요구번호·사업명·수요기관"
            @keyup.enter="loadData"
          >
        </div>
        <div class="filter-group">
          <label>정렬</label>
          <select v-model="sortKey" class="form-select">
            <option value="rateAsc">이익률 낮은 순</option>
            <option value="rateDesc">이익률 높은 순</option>
            <option value="profitDesc">이익 큰 순</option>
            <option value="shipDesc">최근 출하 순</option>
          </select>
        </div>
        <div class="filter-actions">
          <button class="btn-search" :disabled="loading" @click="loadData">
            <i class="fas fa-search" /> 조회
          </button>
          <button class="btn-excel" :disabled="!list || exporting" @click="handleExport">
            <i :class="exporting ? 'fas fa-spinner fa-spin' : 'fas fa-file-excel'" /> 엑셀
          </button>
        </div>
      </div>
    </div>

    <div v-if="loading" class="loading-container">
      <i class="fas fa-spinner fa-spin" />
      <p>계산하는 중...</p>
    </div>
    <div v-else-if="errorMessage" class="error-box">
      <i class="fas fa-exclamation-triangle" /> {{ errorMessage }}
    </div>

    <template v-else-if="list">
      <!-- 합계 카드 -->
      <div class="kpi-grid">
        <div class="kpi">
          <span class="kpi-label">납품완료 계약</span>
          <span class="kpi-value">{{ list.contractCount }}건</span>
          <span class="kpi-sub">계약금액 {{ won(list.contractAmount) }}</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">출하 금액</span>
          <span class="kpi-value">{{ won(list.shippedAmount) }}</span>
          <span class="kpi-sub">공급가(÷1.1) {{ won(list.baseAmount) }}</span>
        </div>
        <div class="kpi" :class="list.profit < 0 ? 'neg' : 'pos'">
          <span class="kpi-label">이익 합계</span>
          <span class="kpi-value">{{ won(list.profit) }}</span>
          <span class="kpi-sub">이익률 {{ pct(list.profitRate) }}</span>
        </div>
        <div class="kpi" :class="{ warn: list.lossCount > 0 }">
          <span class="kpi-label">적자 계약</span>
          <span class="kpi-value">{{ list.lossCount }}건</span>
          <span class="kpi-sub">이익이 0원 미만</span>
        </div>
        <div class="kpi" :class="{ warn: list.unpaidCount > 0 }">
          <span class="kpi-label">미수 계약</span>
          <span class="kpi-value">{{ list.unpaidCount }}건</span>
          <span class="kpi-sub">받은 돈 {{ won(list.receivedAmount) }} · 미수 {{ won(list.unreceivedAmount) }}</span>
        </div>
        <div class="kpi" :class="{ warn: list.flaggedCount > 0 }">
          <span class="kpi-label">확인 필요</span>
          <span class="kpi-value">{{ list.flaggedCount }}건</span>
          <span class="kpi-sub">출하 금액·계약금액 1% 이상 차이 등</span>
        </div>
      </div>

      <div v-if="sortedRows.length === 0" class="empty-box">
        조건에 맞는 납품완료 계약이 없습니다.
      </div>

      <!-- 표 (넓은 화면) -->
      <div v-else class="table-wrap">
        <table class="profit-table">
          <thead>
            <tr>
              <th class="al">계약</th>
              <th>마지막 출하</th>
              <th class="ar">출하 금액</th>
              <th class="ar">공급가(÷1.1)</th>
              <th class="ar">원가</th>
              <th class="ar">운임</th>
              <th class="ar">수수료·비용</th>
              <th class="ar">이익</th>
              <th class="rate-col">이익률</th>
              <th>수금</th>
              <th>확인</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in sortedRows" :key="r.orderId" class="clickable" @click="openDetail(r.orderId)">
              <td class="al">
                <div class="no">{{ r.deliveryRequestNo }}</div>
                <div class="name">{{ r.projectName }}</div>
                <div class="sub">{{ r.client }}</div>
              </td>
              <td>{{ r.lastShipmentDate || '-' }}<div class="sub">출하 {{ r.shipmentCount }}회</div></td>
              <td class="ar">{{ num(r.shippedAmount) }}</td>
              <td class="ar">{{ num(r.baseAmount) }}</td>
              <td class="ar">{{ num(r.goodsCost) }}</td>
              <td class="ar">{{ num(r.shippingCost) }}</td>
              <td class="ar">{{ num(feeTotal(r)) }}</td>
              <td class="ar strong" :class="{ neg: r.profit < 0 }">{{ num(r.profit) }}</td>
              <td class="rate-col">
                <div class="rate-bar">
                  <span class="bar" :class="r.profit < 0 ? 'neg' : 'pos'" :style="{ width: barWidth(r.profitRate) }" />
                  <span class="rate-text" :class="{ neg: r.profit < 0 }">{{ pct(r.profitRate) }}</span>
                </div>
              </td>
              <td>
                <span class="pay-badge" :class="payClass(r.collectionStatus)">{{ COLLECTION_STATUS_LABELS[r.collectionStatus] }}</span>
                <div v-if="r.collectionStatus !== 'PAID'" class="sub">미수 {{ num(r.unreceivedAmount) }}</div>
              </td>
              <td>
                <span v-for="f in r.flags" :key="f" class="flag">{{ flagLabel(f, r) }}</span>
                <span v-if="r.lpFeeExcluded" class="tag">LP 미지급</span>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td class="al">납품완료 {{ list.contractCount }}건 합계</td>
              <td />
              <td class="ar">{{ num(list.shippedAmount) }}</td>
              <td class="ar">{{ num(list.baseAmount) }}</td>
              <td class="ar">{{ num(sumOf('goodsCost')) }}</td>
              <td class="ar">{{ num(sumOf('shippingCost')) }}</td>
              <td class="ar">{{ num(totalFees) }}</td>
              <td class="ar" :class="{ neg: list.profit < 0 }">{{ num(list.profit) }}</td>
              <td class="rate-col">{{ pct(list.profitRate) }}</td>
              <td><span v-if="list.unreceivedAmount" class="sub">미수 {{ num(list.unreceivedAmount) }}</span></td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- 카드 (좁은 화면) -->
      <div class="card-list">
        <div v-for="r in sortedRows" :key="'c' + r.orderId" class="row-card" @click="openDetail(r.orderId)">
          <div class="rc-top">
            <span class="no">{{ r.deliveryRequestNo }}</span>
            <span class="rate-text" :class="{ neg: r.profit < 0 }">{{ pct(r.profitRate) }}</span>
          </div>
          <div class="name">{{ r.projectName }}</div>
          <div class="rc-line"><span>출하 금액</span><b>{{ won(r.shippedAmount) }}</b></div>
          <div class="rc-line"><span>이익</span><b :class="{ neg: r.profit < 0 }">{{ won(r.profit) }}</b></div>
          <div class="rc-line">
            <span>수금</span>
            <b><span class="pay-badge" :class="payClass(r.collectionStatus)">{{ COLLECTION_STATUS_LABELS[r.collectionStatus] }}</span><template v-if="r.collectionStatus !== 'PAID'"> 미수 {{ won(r.unreceivedAmount) }}</template></b>
          </div>
          <div v-if="r.flags.length || r.lpFeeExcluded" class="rc-flags">
            <span v-for="f in r.flags" :key="f" class="flag">{{ flagLabel(f, r) }}</span>
            <span v-if="r.lpFeeExcluded" class="tag">LP 미지급</span>
          </div>
        </div>
      </div>
    </template>

    <!-- 상세 -->
    <Teleport to="body">
      <div v-if="detailOpen" class="modal-overlay" @click.self="closeDetail">
        <div class="detail-modal">
          <div class="dm-header">
            <div>
              <div class="dm-no">{{ detail?.summary.deliveryRequestNo }}</div>
              <div class="dm-name">{{ detail?.summary.projectName }}</div>
            </div>
            <div class="dm-actions">
              <NuxtLink
                v-if="detail?.summary.fundId"
                :to="`/admin/funds/${detail.summary.fundId}`"
                class="btn-link"
              >
                <i class="fas fa-coins" /> 기성청구(수금)에서 보기
              </NuxtLink>
              <button class="btn-close" @click="closeDetail">
                <i class="fas fa-times" />
              </button>
            </div>
          </div>

          <div v-if="detailLoading" class="loading-container">
            <i class="fas fa-spinner fa-spin" />
          </div>

          <div v-else-if="detail" class="dm-body">
            <!-- 왼쪽: 이익 계산서 + 입력 -->
            <section class="statement">
              <h4>이익 계산서</h4>
              <div v-if="detail.summary.flags.length" class="warn-line">
                <i class="fas fa-exclamation-circle" />
                {{ detail.summary.flags.map(f => flagLabel(f, detail!.summary)).join(' · ') }}
                — 계약금액 {{ won(detail.summary.contractAmount) }}, 출하 금액 {{ won(detail.summary.shippedAmount) }}, 받은 돈 {{ won(detail.summary.receivedAmount) }}
              </div>
              <div class="pay-line">
                <span class="pay-badge" :class="payClass(detail.summary.collectionStatus)">{{ COLLECTION_STATUS_LABELS[detail.summary.collectionStatus] }}</span>
                받은 돈 <b>{{ won(detail.summary.receivedAmount) }}</b>
                <template v-if="detail.summary.unreceivedAmount"> · 미수 <b class="neg">{{ won(detail.summary.unreceivedAmount) }}</b></template>
                <span class="sub">(계약금액 대비 · 이익 계산에는 쓰지 않음)</span>
              </div>
              <table class="st-table">
                <tbody>
                  <tr>
                    <td>출하 금액 (부가세 포함)</td>
                    <td class="ar">{{ num(detail.summary.shippedAmount) }}</td>
                  </tr>
                  <tr class="key">
                    <td>공급가 (출하 금액 ÷ 1.1)</td>
                    <td class="ar">{{ num(detail.summary.baseAmount) }}</td>
                  </tr>
                  <tr>
                    <td>− 선금보증 수수료 <span class="in-tag">입력</span></td>
                    <td class="ar">{{ num(detail.summary.advanceGuaranteeFee) }}</td>
                  </tr>
                  <tr>
                    <td>
                      − 원가 (출하분 출고 원가)
                      <div v-if="detail.summary.zeroCostQuantity" class="sub">원가 0원 자체 재고 {{ num(detail.summary.zeroCostQuantity) }}㎡ 포함(0원)</div>
                    </td>
                    <td class="ar">{{ num(detail.summary.goodsCost) }}</td>
                  </tr>
                  <tr>
                    <td>− 운임</td>
                    <td class="ar">{{ num(detail.summary.shippingCost) }}</td>
                  </tr>
                  <tr>
                    <td>− 영업 수수료 (출하 금액 × {{ rateText(detail.summary.salesRate) }})</td>
                    <td class="ar">{{ num(detail.summary.salesFee) }}</td>
                  </tr>
                  <tr>
                    <td>− 리드파워 수수료 ({{ detail.summary.lpFeeExcluded ? '미지급' : '출하 금액 × ' + rateText(detail.summary.ceoRate) }})</td>
                    <td class="ar">{{ num(detail.summary.lpFee) }}</td>
                  </tr>
                  <tr>
                    <td>− 인증관리 (출하 금액 × {{ rateText(detail.summary.certificationRate) }})</td>
                    <td class="ar">{{ num(detail.summary.certificationFee) }}</td>
                  </tr>
                  <tr>
                    <td>− 유지보수 (출하 금액 × {{ rateText(detail.summary.maintenanceRate) }})</td>
                    <td class="ar">{{ num(detail.summary.maintenanceFee) }}</td>
                  </tr>
                  <tr>
                    <td>− 하자보증 수수료 <span class="in-tag">입력</span></td>
                    <td class="ar">{{ num(detail.summary.warrantyFee) }}</td>
                  </tr>
                  <tr>
                    <td>− 기타비용 <span class="in-tag">입력</span><span v-if="detail.summary.otherCostMemo" class="sub"> {{ detail.summary.otherCostMemo }}</span></td>
                    <td class="ar">{{ num(detail.summary.otherCost) }}</td>
                  </tr>
                  <tr class="total" :class="{ neg: detail.summary.profit < 0 }">
                    <td>이익</td>
                    <td class="ar">{{ num(detail.summary.profit) }}</td>
                  </tr>
                  <tr class="total" :class="{ neg: detail.summary.profit < 0 }">
                    <td>이익률</td>
                    <td class="ar">{{ pct(detail.summary.profitRate) }}</td>
                  </tr>
                </tbody>
              </table>
              <p class="note">비율은 커미션율 설정 {{ detail.summary.tierName || '' }} 구간 값입니다.</p>

              <h4>계약별 입력값</h4>
              <div class="adj-grid">
                <label>선금보증 수수료
                  <input v-model.number="form.advanceGuaranteeFee" type="number" min="0" step="1" :disabled="!canEdit" class="form-input">
                </label>
                <label>하자보증 수수료
                  <input v-model.number="form.warrantyFee" type="number" min="0" step="1" :disabled="!canEdit" class="form-input">
                </label>
                <label>기타비용
                  <input v-model.number="form.otherCost" type="number" min="0" step="1" :disabled="!canEdit" class="form-input">
                </label>
                <label>기타비용 내용
                  <input v-model="form.otherCostMemo" type="text" maxlength="200" :disabled="!canEdit" class="form-input" placeholder="예) 추가 하차비">
                </label>
                <label class="check">
                  <input v-model="form.lpFeeExcluded" type="checkbox" :disabled="!canEdit">
                  리드파워 수수료 미지급 (차감하지 않음)
                </label>
                <label class="wide">메모
                  <textarea v-model="form.memo" rows="2" maxlength="500" :disabled="!canEdit" class="form-input" placeholder="예) 하자보증 발행 안 함, B급 포함" />
                </label>
              </div>
              <div class="adj-actions">
                <span v-if="detail.updatedAt" class="sub">마지막 수정 {{ detail.updatedBy }} · {{ formatDateTime(detail.updatedAt) }}</span>
                <button v-if="canEdit" class="btn-save" :disabled="saving" @click="saveAdjustment">
                  <i :class="saving ? 'fas fa-spinner fa-spin' : 'fas fa-save'" /> 저장
                </button>
              </div>
            </section>

            <!-- 오른쪽: 근거 -->
            <section class="evidence">
              <h4>받은 돈 (수금 기록)</h4>
              <table class="ev-table">
                <thead><tr><th>구분</th><th>수금일</th><th class="ar">청구</th><th class="ar">선금공제</th><th class="ar">실수령</th></tr></thead>
                <tbody>
                  <tr v-for="(p, i) in detail.payments" :key="'p' + i" :class="{ muted: !p.paid }">
                    <td>{{ payLabel(p) }}<span v-if="!p.paid" class="sub"> (미지급)</span></td>
                    <td>{{ p.paymentDate || '-' }}</td>
                    <td class="ar">{{ num(p.requestAmount) }}</td>
                    <td class="ar">{{ p.deductionAmount ? num(p.deductionAmount) : '-' }}</td>
                    <td class="ar">{{ num(p.receivedAmount) }}</td>
                  </tr>
                  <tr v-if="!detail.payments.length"><td colspan="5" class="sub">수금 기록이 없습니다.</td></tr>
                </tbody>
              </table>

              <h4>판매 내역 (계약 품목)</h4>
              <table class="ev-table">
                <thead><tr><th class="al">품목</th><th class="ar">수량</th><th class="ar">단가</th><th class="ar">금액</th></tr></thead>
                <tbody>
                  <tr v-for="(s, i) in detail.sales" :key="'s' + i">
                    <td class="al">{{ s.itemName }}<div class="sub">{{ s.specification }}</div></td>
                    <td class="ar">{{ num(s.quantity) }}{{ s.unit ? ' ' + s.unit : '' }}</td>
                    <td class="ar">{{ num(s.unitPrice) }}</td>
                    <td class="ar">{{ num(s.amount) }}</td>
                  </tr>
                </tbody>
              </table>

              <h4>출하별 금액·원가·운임</h4>
              <table class="ev-table">
                <thead><tr><th>출하일</th><th class="al">제조사</th><th class="ar">출하 금액</th><th class="ar">원가</th><th class="ar">운임</th></tr></thead>
                <tbody>
                  <template v-for="s in detail.shipments" :key="'sh' + s.shipmentId">
                    <tr class="clickable" @click="toggleShipment(s.shipmentId)">
                      <td>
                        <i :class="openShipments.has(s.shipmentId) ? 'fas fa-caret-down' : 'fas fa-caret-right'" />
                        {{ s.shipmentDate || '-' }}
                      </td>
                      <td class="al">{{ s.oemName || '-' }}</td>
                      <td class="ar">{{ num(s.shipmentAmount) }}</td>
                      <td class="ar">{{ num(s.goodsCost) }}</td>
                      <td class="ar">{{ num(s.shippingCost) }}<div v-if="s.shippingCost" class="sub">{{ shipTypeLabel(s.shippingCostType) }}</div></td>
                    </tr>
                    <tr v-if="openShipments.has(s.shipmentId)" class="lot-row">
                      <td colspan="5">
                        <div v-for="(l, i) in s.lots" :key="i" class="lot-line">
                          {{ l.skuName || l.skuId }} · {{ l.producerName || '-' }}{{ l.poNo ? ' (' + l.poNo + ')' : '' }}
                          · {{ num(l.quantity) }}㎡ × {{ num(l.unitCost) }} = <b>{{ num(l.amount) }}</b>
                          <span v-if="!l.unitCost" class="tag">원가 0원</span>
                        </div>
                        <div v-if="!s.lots.length" class="sub">출고 로트 기록 없음 — 제조사 원가표로 계산</div>
                      </td>
                    </tr>
                  </template>
                </tbody>
              </table>
            </section>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import {
  getContractProfitList,
  getContractProfitDetail,
  saveContractProfitAdjustment,
  exportContractProfitExcel,
  type ContractProfitList,
  type ContractProfitRow,
  type ContractProfitDetail,
  type ContractProfitPayment,
  type ContractProfitFlag,
  type CollectionStatus,
  COLLECTION_STATUS_LABELS
} from '~/services/contract-profit.service'
import { formatDateTime } from '~/utils/format'
import { usePermissionStore } from '~/stores/permission'

definePageMeta({
  layout: 'admin',
  pageTitle: '계약별 수익 현황'
})

const permission = usePermissionStore()
const canEdit = computed(() => ['SYSTEM_ADMIN', 'LEADPOWER_MANAGER'].includes(String(permission.currentUserRole || '')))

const fromDate = ref('')
const toDate = ref('')
const keyword = ref('')
const sortKey = ref<'rateAsc' | 'rateDesc' | 'profitDesc' | 'shipDesc'>('rateAsc')

const list = ref<ContractProfitList | null>(null)
const loading = ref(false)
const exporting = ref(false)
const errorMessage = ref('')

const query = () => ({ fromDate: fromDate.value || undefined, toDate: toDate.value || undefined, keyword: keyword.value })

async function loadData () {
  loading.value = true
  errorMessage.value = ''
  try {
    list.value = await getContractProfitList(query())
  } catch (e) {
    errorMessage.value = e instanceof Error ? e.message : '계약별 수익을 불러오지 못했습니다.'
  } finally {
    loading.value = false
  }
}

async function handleExport () {
  exporting.value = true
  try {
    await exportContractProfitExcel(query())
  } catch (e) {
    alert(e instanceof Error ? e.message : '엑셀 내려받기에 실패했습니다.')
  } finally {
    exporting.value = false
  }
}

const sortedRows = computed<ContractProfitRow[]>(() => {
  const rows = [...(list.value?.rows || [])]
  const rateOf = (r: ContractProfitRow) => r.profitRate ?? Number.NEGATIVE_INFINITY
  switch (sortKey.value) {
    case 'rateDesc': return rows.sort((a, b) => rateOf(b) - rateOf(a))
    case 'profitDesc': return rows.sort((a, b) => b.profit - a.profit)
    case 'shipDesc': return rows.sort((a, b) => String(b.lastShipmentDate || '').localeCompare(String(a.lastShipmentDate || '')))
    default: return rows.sort((a, b) => rateOf(a) - rateOf(b))
  }
})

const feeTotal = (r: ContractProfitRow) =>
  r.advanceGuaranteeFee + r.salesFee + r.lpFee + r.certificationFee + r.maintenanceFee + r.warrantyFee + r.otherCost
const sumOf = (k: 'goodsCost' | 'shippingCost') => (list.value?.rows || []).reduce((s, r) => s + Number(r[k] || 0), 0)
const totalFees = computed(() => (list.value?.rows || []).reduce((s, r) => s + feeTotal(r), 0))

const num = (v: number | null | undefined) => (v === null || v === undefined) ? '-' : new Intl.NumberFormat('ko-KR').format(Number(v))
const won = (v: number | null | undefined) => (v === null || v === undefined) ? '-' : `${num(v)}원`
const pct = (v: number | null | undefined) => (v === null || v === undefined) ? '-' : `${Number(v).toFixed(2)}%`
const rateText = (v: number | null | undefined) => (v === null || v === undefined) ? '-' : `${Number(v)}%`
const barWidth = (v: number | null) => `${Math.min(100, Math.abs(Number(v || 0)) * 3)}%`

function flagLabel (f: ContractProfitFlag, _r: ContractProfitRow): string {
  if (f === 'SHIPPED_DIFF') { return '계약금액과 차이' }
  return '초과 수금'
}
const payClass = (s: CollectionStatus) => s === 'PAID' ? 'paid' : s === 'PARTIAL' ? 'partial' : 'unpaid'
function payLabel (p: ContractProfitPayment): string {
  if (p.paymentType === 'ADVANCE') { return '선금' }
  if (p.paymentType === 'BALANCE') { return '잔금' }
  return `기성${p.seq ? ' ' + p.seq + '차' : ''}`
}
function shipTypeLabel (t: string | null): string {
  if (t === 'LP_BEARS') { return '리드파워 부담' }
  if (t === 'PAID_TO_OEM') { return '제조사에 지급' }
  if (t === 'OEM_BEARS') { return '제조사 부담' }
  return ''
}

// ===== 상세 =====
const detailOpen = ref(false)
const detailLoading = ref(false)
const detail = ref<ContractProfitDetail | null>(null)
const saving = ref(false)
const openShipments = ref(new Set<number>())
const form = ref({ advanceGuaranteeFee: 0, warrantyFee: 0, otherCost: 0, otherCostMemo: '', lpFeeExcluded: false, memo: '' })

function fillForm (d: ContractProfitDetail) {
  form.value = {
    advanceGuaranteeFee: d.summary.advanceGuaranteeFee || 0,
    warrantyFee: d.summary.warrantyFee || 0,
    otherCost: d.summary.otherCost || 0,
    otherCostMemo: d.summary.otherCostMemo || '',
    lpFeeExcluded: d.summary.lpFeeExcluded,
    memo: d.summary.memo || ''
  }
}

async function openDetail (orderId: number) {
  detailOpen.value = true
  detailLoading.value = true
  detail.value = null
  openShipments.value = new Set()
  try {
    detail.value = await getContractProfitDetail(orderId)
    fillForm(detail.value)
  } catch (e) {
    alert(e instanceof Error ? e.message : '상세를 불러오지 못했습니다.')
    detailOpen.value = false
  } finally {
    detailLoading.value = false
  }
}
function closeDetail () { detailOpen.value = false }
function toggleShipment (id: number) {
  const s = new Set(openShipments.value)
  if (s.has(id)) { s.delete(id) } else { s.add(id) }
  openShipments.value = s
}

async function saveAdjustment () {
  if (!detail.value) { return }
  const f = form.value
  // 숫자 칸을 비우면 0 으로 저장 (v-model.number 는 빈 칸을 '' 로 준다)
  const n = (v: unknown) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v))) ? 0 : Number(v)
  if ([f.advanceGuaranteeFee, f.warrantyFee, f.otherCost].some(v => n(v) < 0)) {
    alert('금액은 0 이상으로 입력하세요.')
    return
  }
  saving.value = true
  try {
    const orderId = detail.value.summary.orderId
    detail.value = await saveContractProfitAdjustment(orderId, {
      advanceGuaranteeFee: n(f.advanceGuaranteeFee),
      warrantyFee: n(f.warrantyFee),
      otherCost: n(f.otherCost),
      otherCostMemo: f.otherCostMemo || null,
      lpFeeExcluded: f.lpFeeExcluded,
      memo: f.memo || null
    })
    fillForm(detail.value)
    // 목록의 그 계약 줄도 새 계산으로 바꾼다
    if (list.value) {
      const idx = list.value.rows.findIndex(r => r.orderId === orderId)
      if (idx >= 0) { list.value.rows.splice(idx, 1, detail.value.summary) }
      await loadData()
    }
  } catch (e) {
    alert(e instanceof Error ? e.message : '저장에 실패했습니다.')
  } finally {
    saving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/admin-buttons.css';
@import '@/assets/css/admin-search.css';

.contract-profit { padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
.guide-list { margin: 0; padding-left: 1.1rem; line-height: 1.7; }
.filter-row { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: flex-end; }
.filter-group { display: flex; flex-direction: column; gap: 0.3rem; }
.filter-group.grow { flex: 1; min-width: 200px; }
.filter-group label { font-size: 0.8rem; color: #555; font-weight: 600; }
.date-range { display: flex; align-items: center; gap: 0.3rem; }
.filter-actions { display: flex; gap: 0.5rem; }
.btn-search, .btn-excel, .btn-save {
  min-height: 40px; padding: 0 1rem; border-radius: 6px; border: 1px solid #cbd5e1; background: #fff; cursor: pointer; font-weight: 600;
}
.btn-search { background: #2563eb; color: #fff; border-color: #2563eb; }
.btn-excel { color: #15803d; border-color: #86efac; }
.btn-save { background: #16a34a; color: #fff; border-color: #16a34a; }
.btn-search:disabled, .btn-excel:disabled, .btn-save:disabled { opacity: 0.6; cursor: default; }

.loading-container, .empty-box, .error-box { padding: 2rem; text-align: center; color: #64748b; }
.error-box { color: #b91c1c; }

.kpi-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.75rem; }
.kpi { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 0.9rem 1rem; display: flex; flex-direction: column; gap: 0.2rem; }
.kpi-label { font-size: 0.8rem; color: #64748b; font-weight: 600; }
.kpi-value { font-size: 1.25rem; font-weight: 800; color: #0f172a; }
.kpi-sub { font-size: 0.78rem; color: #94a3b8; }
.kpi.pos .kpi-value { color: #15803d; }
.kpi.neg .kpi-value, .kpi.warn .kpi-value { color: #b91c1c; }

.table-wrap { overflow-x: auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; }
.profit-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
.profit-table th, .profit-table td { padding: 0.55rem 0.42rem; border-bottom: 1px solid #f1f5f9; text-align: center; white-space: nowrap; }
.profit-table th { background: #f8fafc; color: #475569; font-weight: 700; }
.profit-table tfoot td { background: #f8fafc; font-weight: 800; }
.al { text-align: left !important; }
.ar { text-align: right !important; font-variant-numeric: tabular-nums; }
.strong { font-weight: 800; }
.neg { color: #b91c1c !important; }
.no { font-weight: 700; color: #1e293b; }
.name { white-space: normal; max-width: 320px; color: #334155; }
.sub { font-size: 0.75rem; color: #94a3b8; white-space: normal; }
.clickable { cursor: pointer; }
.clickable:hover { background: #f8fafc; }
.rate-col { min-width: 108px; }
.rate-bar { display: flex; align-items: center; gap: 0.4rem; }
.bar { height: 8px; border-radius: 4px; min-width: 2px; }
.bar.pos { background: #22c55e; }
.bar.neg { background: #ef4444; }
.rate-text { font-weight: 700; font-variant-numeric: tabular-nums; }
.flag { display: inline-block; margin: 1px; padding: 1px 6px; border-radius: 4px; background: #fef3c7; color: #92400e; font-size: 0.72rem; font-weight: 700; }
.tag { display: inline-block; margin: 1px; padding: 1px 6px; border-radius: 4px; background: #e2e8f0; color: #475569; font-size: 0.72rem; }
/* 수금 상태 — 이익 계산과 별개로 돈을 받았는지만 */
.pay-badge { display: inline-block; padding: 1px 7px; border-radius: 10px; font-size: 0.72rem; font-weight: 700; white-space: nowrap; }
.pay-badge.paid { background: #dcfce7; color: #166534; }
.pay-badge.partial { background: #fef3c7; color: #92400e; }
.pay-badge.unpaid { background: #fee2e2; color: #b91c1c; }
.pay-line { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; font-size: 0.84rem; margin-bottom: 0.5rem; }
.pay-line .neg { color: #b91c1c; }

.card-list { display: none; flex-direction: column; gap: 0.6rem; }
.row-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 0.8rem; cursor: pointer; }
.rc-top { display: flex; justify-content: space-between; }
.rc-line { display: flex; justify-content: space-between; font-size: 0.85rem; margin-top: 0.25rem; }
.rc-flags { margin-top: 0.4rem; }

/* 상세 */
.modal-overlay { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.45); z-index: 1000; display: flex; justify-content: center; align-items: flex-start; padding: 2rem 1rem; overflow-y: auto; }
.detail-modal { background: #fff; border-radius: 12px; width: 100%; max-width: 1180px; box-shadow: 0 10px 30px rgba(0,0,0,0.2); }
.dm-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; padding: 1rem 1.2rem; border-bottom: 1px solid #e2e8f0; }
.dm-no { font-weight: 800; color: #1e293b; }
.dm-name { color: #475569; font-size: 0.9rem; }
.dm-actions { display: flex; align-items: center; gap: 0.5rem; }
.btn-link { font-size: 0.85rem; color: #2563eb; text-decoration: none; padding: 0.4rem 0.6rem; border: 1px solid #bfdbfe; border-radius: 6px; min-height: 36px; display: inline-flex; align-items: center; gap: 0.3rem; }
.btn-close { width: 40px; height: 40px; border: none; background: #f1f5f9; border-radius: 8px; cursor: pointer; }
.dm-body { display: grid; grid-template-columns: 420px 1fr; gap: 1.2rem; padding: 1rem 1.2rem 1.4rem; }
.dm-body h4 { margin: 0.8rem 0 0.4rem; font-size: 0.92rem; color: #0f172a; }
.dm-body h4:first-child { margin-top: 0; }
.warn-line { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; border-radius: 6px; padding: 0.5rem 0.6rem; font-size: 0.82rem; margin-bottom: 0.5rem; }
.st-table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
.st-table td { padding: 0.4rem 0.5rem; border-bottom: 1px solid #f1f5f9; }
.st-table tr.key td { font-weight: 700; background: #f8fafc; }
.st-table tr.total td { font-weight: 800; font-size: 0.95rem; background: #f0fdf4; color: #15803d; }
.st-table tr.total.neg td { background: #fef2f2; color: #b91c1c; }
.in-tag { font-size: 0.68rem; color: #2563eb; border: 1px solid #bfdbfe; border-radius: 3px; padding: 0 3px; margin-left: 2px; }
.note { font-size: 0.75rem; color: #94a3b8; margin: 0.3rem 0 0; }
.adj-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem 0.7rem; }
.adj-grid label { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.8rem; color: #475569; font-weight: 600; }
.adj-grid label.check { flex-direction: row; align-items: center; gap: 0.4rem; grid-column: 1 / -1; min-height: 40px; }
.adj-grid label.wide { grid-column: 1 / -1; }
.adj-grid .form-input { min-height: 38px; }
.adj-actions { display: flex; justify-content: space-between; align-items: center; margin-top: 0.6rem; gap: 0.5rem; }
.ev-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; margin-bottom: 0.4rem; }
.ev-table th, .ev-table td { padding: 0.4rem 0.5rem; border-bottom: 1px solid #f1f5f9; text-align: center; }
.ev-table th { background: #f8fafc; color: #475569; }
.ev-table tr.muted td { color: #94a3b8; }
.lot-row td { background: #f8fafc; text-align: left; }
.lot-line { font-size: 0.78rem; color: #475569; padding: 0.1rem 0; }

@media (max-width: 1400px) {
  .kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 1100px) {
  .kpi-grid { grid-template-columns: repeat(2, 1fr); }
  .dm-body { grid-template-columns: 1fr; }
}
@media (max-width: 768px) {
  .contract-profit { padding: 0.75rem; }
  .filter-group, .filter-group.grow { width: 100%; min-width: 0; }
  .date-range { width: 100%; }
  .date-range input { flex: 1; min-width: 0; }
  .filter-group .form-input, .filter-group .form-select { width: 100%; box-sizing: border-box; }
  .kpi-value { font-size: 1.05rem; word-break: keep-all; }
  .table-wrap { display: none; }
  .card-list { display: flex; }
  .filter-actions { width: 100%; }
  .filter-actions button { flex: 1; }
  .modal-overlay { padding: 0; }
  .detail-modal { border-radius: 0; min-height: 100vh; }
  .adj-grid { grid-template-columns: 1fr; }
  .ev-table { font-size: 0.75rem; }
}
</style>
