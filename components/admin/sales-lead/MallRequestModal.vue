<!--
  공모·낙찰 수집 «쇼핑몰 조달» 상세 (2026-11-11)
  - 쇼핑몰 납품요구 1건: 수요기관·계약업체·접수일 + 수집 품명 품목(규격·단가·수량·금액·차수)
  - 원천은 조달 영업 현황과 같은 데이터 — 금액은 품목별 최신 차수 누적 금액
-->
<template>
  <Teleport to="body">
    <div class="modal-overlay" @click.self="emit('close')">
      <div class="modal-content mall-modal">
        <div class="modal-header">
          <h3>쇼핑몰 납품요구 — {{ row.dlvrReqNm || row.dlvrReqNo }}</h3>
          <button type="button" class="modal-close" @click="emit('close')">
            <i class="fas fa-times" />
          </button>
        </div>

        <div class="modal-body">
          <dl class="info-grid">
            <dt>납품요구번호</dt>
            <dd>{{ row.dlvrReqNo }}<span v-if="row.chgOrd" class="text-muted"> · {{ row.chgOrd }}차 변경</span></dd>
            <dt>접수일</dt>
            <dd>{{ row.rcptDate || '-' }}</dd>
            <dt>수요기관</dt>
            <dd>
              {{ row.dminsttNm || '-' }}
              <span v-if="row.dminsttRgnNm" class="text-muted"> · {{ row.dminsttRgnNm }}</span>
              <span v-if="row.regionName" class="region-tag">{{ row.regionName }}</span>
            </dd>
            <dt>계약업체</dt>
            <dd>
              <b>{{ row.corpNm || '-' }}</b>
              <span v-if="row.corpBizno" class="text-muted"> · {{ formatBizno(row.corpBizno) }}</span>
            </dd>
            <dt>금액</dt>
            <dd><b>{{ row.amount === null ? '-' : formatNumber(row.amount) + '원' }}</b> <span class="text-muted">(수집 품명 품목 합)</span></dd>
          </dl>

          <h4 class="items-title">
            품목
          </h4>
          <div v-if="loading" class="loading-message">
            <i class="fas fa-spinner fa-spin" />
            <p>불러오는 중...</p>
          </div>
          <div v-else-if="errorMessage" class="no-data-message">
            <p>{{ errorMessage }}</p>
          </div>
          <div v-else class="table-container">
            <table class="data-table mall-items-table">
              <thead>
                <tr>
                  <th>세부품명</th>
                  <th>규격</th>
                  <th>단가</th>
                  <th>수량</th>
                  <th>금액(원)</th>
                  <th>차수</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="it in items" :key="it.prdctSno">
                  <td class="text-left">
                    {{ it.dtilPrdctClsfcNm || it.prdctClsfcNm || '-' }}
                  </td>
                  <td class="text-left spec-cell">
                    {{ it.prdctIdntNm || '-' }}
                  </td>
                  <td class="text-right nowrap">
                    {{ it.uprc === null ? '-' : formatNumber(it.uprc) }}
                  </td>
                  <td class="text-right nowrap">
                    {{ it.qty === null ? '-' : formatNumber(it.qty) }}{{ it.unit ? ' ' + it.unit : '' }}
                  </td>
                  <td class="text-right nowrap">
                    {{ it.amt === null ? '-' : formatNumber(it.amt) }}
                  </td>
                  <td class="nowrap">
                    {{ it.chgOrd ?? '-' }}<span v-if="it.fnlYn === 'Y'" class="text-muted"> (최종)</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="items.length && items[0].cntrctNo" class="text-muted small foot-note">
            계약번호 {{ items[0].cntrctNo }}<template v-if="items[0].cntrctStleNm">
              · {{ items[0].cntrctStleNm }}
            </template>
          </p>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { salesLeadService } from '~/services/sales-lead.service'
import { formatNumber } from '~/utils/format'
import { toApiError } from '~/utils/api-error'
import { formatBizno, type MallRequestItem, type MallRequestRow } from '~/types/sales-lead'

const props = defineProps<{ row: MallRequestRow }>()
const emit = defineEmits<{ close: [] }>()

const items = ref<MallRequestItem[]>([])
const loading = ref(true)
const errorMessage = ref('')

onMounted(async () => {
  try {
    items.value = await salesLeadService.getMallItems(props.row.dlvrReqNo)
  } catch (e) {
    errorMessage.value = toApiError(e).message
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.mall-modal {
  max-width: 820px;
}

.info-grid {
  display: grid;
  grid-template-columns: 110px 1fr;
  gap: 0.4rem 0.75rem;
  margin: 0 0 1rem;
  font-size: 0.875rem;
}

.info-grid dt {
  color: #64748b;
}

.info-grid dd {
  margin: 0;
}

.region-tag {
  display: inline-block;
  margin-left: 0.35rem;
  padding: 0 0.4rem;
  border-radius: 4px;
  background: #e0f2fe;
  color: #075985;
  font-size: 0.75rem;
}

.items-title {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
}

/* 품목 표가 모달 안에 다 보이게 — 열 폭 고정, 규격만 줄바꿈 */
/* ⚠ «items-table» 이름은 공통 admin-detail.css 가 최소 폭 1,070px 으로 쓰고 있어 피한다 */
.table-container .mall-items-table {
  table-layout: fixed;
  width: 100%;
  min-width: 0;
}

.mall-items-table th,
.mall-items-table td {
  padding: 0.5rem 0.4rem;
}

.mall-items-table th:nth-child(1) { width: 17%; }
.mall-items-table th:nth-child(2) { width: 33%; }
.mall-items-table th:nth-child(3) { width: 11%; }
.mall-items-table th:nth-child(4) { width: 13%; }
.mall-items-table th:nth-child(5) { width: 15%; }
.mall-items-table th:nth-child(6) { width: 11%; }

.spec-cell {
  white-space: normal;
  word-break: break-all;
  text-align: left;
}

.nowrap {
  white-space: nowrap;
}

.foot-note {
  margin-top: 0.5rem;
}

@media (max-width: 640px) {
  .info-grid {
    grid-template-columns: 90px 1fr;
  }
}
</style>
