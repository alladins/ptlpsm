<template>
  <div class="order-edit">
    <!-- 페이지 헤더 -->
    <PageHeader
      title="납품요구 수정"
      description="납품요구 정보를 수정합니다."
      icon="order"
      icon-color="purple"
    >
      <template #actions>
        <button class="btn-action btn-secondary" :disabled="pdfLoading" @click="openOriginalPdf">
          <i class="fas fa-file-pdf" />
          {{ pdfLoading ? '여는 중...' : '원본 PDF' }}
        </button>
        <button class="btn-action btn-secondary" @click="goBack">
          <i class="fas fa-list" />
          목록
        </button>
      </template>
    </PageHeader>

    <LoadingSection v-if="loading" />
    <ErrorSection v-else-if="!orderData && !loading" message="납품요구 정보를 찾을 수 없습니다." />

    <div v-else class="content-section">
      <!-- 탭 네비게이션 -->
      <div class="tab-navigation">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          class="tab-button"
          :class="{ active: activeTab === tab.id }"
          @click="activeTab = tab.id"
        >
          <i :class="tab.icon" />
          <span>{{ tab.label }}</span>
          <span v-if="tab.badge" class="tab-badge">{{ tab.badge }}</span>
        </button>
      </div>

      <!-- 기본정보 탭 -->
      <div v-show="activeTab === 'info'" class="tab-content">
        <!-- 취소된 이전 납품요구번호 (새 납품요구서로 바뀐 경우) — 목록에서 바로 오는 화면이라 접힘 영역 밖에 둔다 -->
        <div v-if="orderData?.prevDeliveryRequestNo" class="order-prev-no-banner">
          <i class="fas fa-history" />
          <span>
            이전 납품요구번호 <strong>{{ orderData.prevDeliveryRequestNo }}</strong>
            <template v-if="orderData.prevRequestCancelledDate"> ({{ orderData.prevRequestCancelledDate }} 취소)</template>
            → 현재 번호로 새로 발행된 건입니다.
          </span>
        </div>

        <!-- 분할납품요구서 정보 (접기/펼치기, 기본 접힘) -->
        <AccordionSection
          title="분할납품요구서 정보"
          :summary="splitInfoSummary"
          :default-expanded="false"
        >
          <div class="split-info-grid">
          <!-- 1. 계약 정보 -->
          <div class="info-group">
            <div class="info-group-header">
              <i class="fas fa-file-alt" />
              <span>계약 정보</span>
            </div>
            <!-- 1줄: 계약번호 / 계약일자 / 선고지번호 -->
            <!-- 2줄: 납품요구번호 / 납품요구일자 / 주문상태 -->
            <div class="info-grid grid-3">
              <FormField label="계약번호">
                <input type="text" :value="orderData?.contractId || '-'" class="form-input-sm" style="width: 100%;" readonly>
              </FormField>
              <FormField label="계약일자">
                <input type="text" :value="orderData?.contractDate || '-'" class="form-input-sm" style="width: 100%;" readonly>
              </FormField>
              <FormField label="선고지번호">
                <input type="text" :value="orderData?.preNotificationNo || '-'" class="form-input-xs" style="width: 100%;" readonly>
              </FormField>
              <FormField label="납품요구번호">
                <input type="text" :value="orderData?.deliveryRequestNo || '-'" class="form-input-sm" style="width: 100%;" readonly>
              </FormField>
              <FormField label="납품요구일자">
                <input type="text" :value="orderData?.deliveryRequestDate || '-'" class="form-input-sm" style="width: 100%;" readonly>
              </FormField>
              <FormField label="주문상태">
                <span class="status-badge" :class="getOrderStatusClass(orderData?.status)">
                  {{ getOrderStatusLabel(orderData?.status) }}
                </span>
              </FormField>
            </div>
            <div class="info-group-header">
              <i class="fas fa-file-contract" />
              <span>계약 상세</span>
            </div>
            <div class="info-grid grid-4">
              <FormField label="나라장터번호">
                <input type="text" :value="orderData?.naraJangteoNo || '-'" class="form-input-sm" readonly>
              </FormField>
              <FormField label="지급방법">
                <input type="text" :value="orderData?.paymentMethod || '-'" class="form-input-sm" readonly>
              </FormField>
              <FormField label="사업명" grid-2>
                <input type="text" :value="orderData?.projectName || '-'" class="form-input-md" style="width: 370px" readonly>
              </FormField>
            </div>
          </div>

          <!-- 2. 수요기관 정보 -->
          <div class="info-group">
            <div class="info-group-header">
              <i class="fas fa-building" />
              <span>수요기관 정보</span>
            </div>
            <div class="info-grid grid-4">
              <FormField label="수요기관명" style="grid-column: span 2;">
                <input type="text" :value="orderData?.client || '-'" class="form-input-md" style="width: 100%;" readonly>
              </FormField>
              <FormField label="기관번호">
                <input type="text" :value="orderData?.clientNo || '-'" class="form-input-sm" readonly>
              </FormField>
              <FormField label="우편번호">
                <input type="text" :value="orderData?.clientPostalCode || '-'" class="form-input-sm" readonly>
              </FormField>
              <FormField label="주소" full-width>
                <input type="text" :value="orderData?.clientAddress || '-'" class="form-input-lg" style="width: 100%;" readonly>
              </FormField>
              <FormField label="전화번호">
                <input type="text" :value="orderData?.clientPhoneNumber || '-'" class="form-input" readonly>
              </FormField>
              <FormField label="팩스번호">
                <input type="text" :value="orderData?.clientFaxNumber || '-'" class="form-input" readonly>
              </FormField>
              <FormField label="담당자">
                <input type="text" :value="orderData?.clientManagerName || '-'" class="form-input" readonly>
              </FormField>
            </div>
          </div>

          <!-- 3. 기타 정보 -->
          <div class="info-group">
            <div class="info-group-header">
              <i class="fas fa-clipboard-list" />
              <span>기타 정보</span>
            </div>
            <!-- 1줄: 건설사 / 분할납품 / 하자담보책임기간 -->
            <div class="info-grid grid-3">
              <FormField label="건설사">
                <select
                  v-model="formData.builderCompanyId"
                  class="form-input-sm"
                  style="width: 100%;"
                  @change="handleBuilderChange"
                >
                  <option :value="null">
                    선택하세요
                  </option>
                  <option
                    v-for="company in builderOptions"
                    :key="company.id"
                    :value="company.id"
                  >
                    {{ company.companyName }}
                  </option>
                </select>
              </FormField>
              <FormField label="분할납품">
                <input type="text" :value="orderData?.partialDelivery || '-'" class="form-input-xs" style="width: 100%;" readonly>
              </FormField>
              <FormField label="하자담보책임기간">
                <input type="text" :value="orderData?.warrantyPeriod || '-'" class="form-input-xs" style="width: 100%;" readonly>
              </FormField>
            </div>
            <!-- 2줄: 검사기관 / 인수기관 -->
            <div class="info-grid grid-2">
              <FormField label="검사기관">
                <input type="text" :value="orderData?.inspectionAgency || '-'" class="form-input-md" style="width: 100%;" readonly>
              </FormField>
              <FormField label="인수기관">
                <input type="text" :value="orderData?.acceptanceAgency || '-'" class="form-input-md" style="width: 100%;" readonly>
              </FormField>
            </div>
          </div>

          <!-- 4. 금액 정보 -->
          <div class="info-group amount-group">
            <div class="info-group-header">
              <i class="fas fa-won-sign" />
              <span>금액 정보</span>
            </div>
            <!-- 등록 화면과 동일한 3박스 구조 (품목총액 + 수수료 = 총 계약금액) -->
            <div class="amount-display">
              <div class="amount-item">
                <label>품목총액</label>
                <span>{{ formatCurrency(orderData?.itemTotalAmount || 0) }}</span>
              </div>
              <span class="amount-operator">+</span>
              <div class="amount-item">
                <label>수수료</label>
                <span>{{ formatCurrency(orderData?.commission || 0) }}</span>
              </div>
              <span class="amount-operator">=</span>
              <div class="amount-item total">
                <label>총 계약금액</label>
                <span>{{ formatCurrency(orderData?.totalAmount || 0) }}</span>
              </div>
            </div>
          </div>
          </div>
        </AccordionSection>

        <!-- 영업 담당자 (수요기관 정보 바로 아래, 늘 펼쳐 보임) — 발주 [저장]과 별개로 고르는 즉시 반영 -->
        <div class="info-group sales-manager-group">
          <div class="info-group-header">
            <i class="fas fa-user-tie" />
            <span>영업 담당자</span>
          </div>
          <GuideNotice v-if="canAssignSales" tone="info" icon="fa-link" open-label="자세히 보기">
            <template #summary>
              고르는 즉시 저장되며, 변경·추가계약까지 <b>계약 묶음 전체</b>가 같은 담당자로 바뀝니다
            </template>
            <ul class="sm-guide-list">
              <li>영업 담당자·대리점 직원은 <b>자기가 담당한 납품요구만</b> 봅니다. 미지정이면 영업 화면에 나오지 않습니다.</li>
              <li>기준계약(-00)과 변경·추가계약(-01 …)은 늘 같은 담당자입니다. 어느 쪽에서 바꿔도 묶음 전체가 바뀝니다.</li>
              <li>같은 묶음의 납품완료 건 담당자(커미션 담당자 판정에 쓰임)도 함께 바뀝니다.</li>
              <li>아래 [저장] 버튼은 담당자를 건드리지 않습니다.</li>
            </ul>
            <template #note>이미 만들어진 커미션 정산 내역은 바뀌지 않습니다. 정산 내역이 있는 발주는 저장 전에 한 번 더 확인을 묻습니다.</template>
          </GuideNotice>
          <SalesManagerPicker
            :order-id="orderId"
            :current-sales-id="orderData?.salesId ?? null"
            :current-name="orderData?.salesName ?? null"
            :current-agency-name="orderData?.salesAgencyName ?? null"
            :readonly="!canAssignSales"
            :busy="salesSaving"
            @select="assignSalesManager"
          />
          <p v-if="salesSaveMessage" class="sm-save-msg" :class="salesSaveMessageTone" role="status">
            <i class="fas" :class="salesSaveMessageTone === 'ok' ? 'fa-check-circle' : 'fa-exclamation-circle'" />
            {{ salesSaveMessage }}
          </p>
          <!-- 커미션 정산 내역 경고 (확인하면 그대로 진행) -->
          <SalesManagerSettledWarningModal
            :warning="settledWarning"
            :target-label="settledTargetLabel"
            :busy="salesSaving"
            @confirm="confirmSettledSalesManager"
            @cancel="cancelSettledSalesManager"
          />
        </div>

        <!-- 대체 지정 해제 안내 (2026-11-02) — 변경계약 등록으로 «대체 지정»이 정리된 계약이면 확인 위치를 알려 준다 -->
        <GuideNotice
          v-if="allocReleaseDeliveryDoneId"
          class="alloc-release-guide"
          tone="info"
          icon="fa-info-circle"
          :default-open="true"
          summary="이 계약은 변경계약 등록으로 «대체 지정»이 정리되었습니다. 먼저 다른 품목으로 대신 집계하던 출하가 실제 나간 품목 그대로 납품으로 잡혔습니다."
        >
          <p class="alloc-release-path">
            자세한 내용은 <b>[납품관리 → 납품완료 → 해당 건 상세 → 수량 변경 이력]</b>에서 확인할 수 있습니다.
            사유가 <b>«대체 지정 해제(납품 집계)»</b>인 줄이 정리된 내용입니다.
          </p>
          <NuxtLink
            :to="`/admin/delivery-done/detail/${allocReleaseDeliveryDoneId}?focus=quantity-history`"
            class="alloc-release-link"
          >
            <i class="fas fa-arrow-right" /> 수량 변경 이력 보기
          </NuxtLink>
        </GuideNotice>

        <!-- 납품 목록 -->
        <FormSection title="납품 목록" style="margin-top: 1.5rem">
          <div class="table-wrapper">
            <table class="items-table">
              <thead>
                <tr>
                  <th class="col-no">
                    순번
                  </th>
                  <th class="col-name">
                    품명
                  </th>
                  <th class="col-spec">
                    규격
                  </th>
                  <th class="col-unit">
                    단위
                  </th>
                  <th class="col-price">
                    단가
                  </th>
                  <th class="col-qty">
                    수량
                  </th>
                  <th class="col-amount">
                    금액
                  </th>
                  <th class="col-location">
                    납품장소
                  </th>
                  <th class="col-deadline">
                    납품기한
                  </th>
                  <th class="col-terms">
                    납품조건
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="items.length === 0">
                  <td colspan="10" class="empty-row">
                    등록된 납품 품목이 없습니다.
                  </td>
                </tr>
                <tr v-for="(item, index) in items" :key="index">
                  <td class="text-center">
                    {{ index + 1 }}
                  </td>
                  <td><input :value="item.productName" type="text" readonly class="input-w80 text-center"></td>
                  <td><input :value="item.specification" type="text" readonly></td>
                  <td><input :value="item.unit" type="text" readonly class="input-w66 text-center"></td>
                  <td class="text-right">
                    <input :value="formatNumber(item.unitPrice)" type="text" readonly class="input-w66 text-right">
                  </td>
                  <td class="text-right">
                    <input :value="item.quantity" type="text" readonly class="input-w66 text-right">
                  </td>
                  <td class="text-right">
                    <input :value="formatNumber(item.unitPrice * item.quantity)" type="text" readonly class="input-w66 text-right">
                  </td>
                  <td><input :value="item.deliveryLocation || '-'" type="text" readonly class="input-w75 text-center"></td>
                  <td><input :value="item.deliveryDeadline || '-'" type="text" readonly class="input-w66 text-center"></td>
                  <td><input :value="item.deliveryTerms || '-'" type="text" readonly class="input-w66 text-center"></td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- 합계 정보 -->
          <div class="summary-info">
            <div class="summary-item">
              <label>수량합계:</label>
              <span>{{ formatNumber(totalQuantity) }}</span>
            </div>
            <div class="summary-item">
              <label>품목총액:</label>
              <span>{{ formatCurrency(orderData?.itemTotalAmount || 0) }}</span>
            </div>
          </div>
        </FormSection>

        <!-- 저장 버튼 -->
        <div class="form-actions">
          <button type="button" class="btn-secondary" @click="goBack">
            취소
          </button>
          <button
            type="button"
            class="btn-primary"
            :disabled="submitting || !canEdit || !hasBuilderChanged"
            :title="!canEdit ? '수정 권한이 없습니다' : !hasBuilderChanged ? '변경된 내용이 없습니다' : ''"
            @click="handleSave"
          >
            {{ submitting ? '저장 중...' : '저장' }}
          </button>
        </div>
      </div>

      <!-- 기성/납품확인 탭 -->
      <div v-show="activeTab === 'baseline'" class="tab-content">
        <div class="baseline-section">
          <!-- 진행 현황 -->
          <div class="progress-summary">
            <div class="progress-info">
              <i class="fas fa-tasks" />
              <span>진행 현황: </span>
              <strong>{{ baselineProgress.confirmed }}/{{ baselineProgress.total }} 확정</strong>
            </div>
          </div>

          <!-- 차수 목록 테이블 -->
          <div class="table-container">
            <table class="data-table">
              <thead>
                <tr>
                  <th>차수</th>
                  <th>청구일</th>
                  <th class="col-amount">
                    청구금액
                  </th>
                  <th>서명상태</th>
                  <th>수금일</th>
                  <th>상태</th>
                  <th>PDF</th>
                  <th>수금확인</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="progressPayments.length === 0">
                  <td colspan="8" class="no-data">
                    기성금 이력이 없습니다.
                  </td>
                </tr>
                <tr v-for="payment in progressPayments" v-else :key="payment.requestId || payment.paymentId">
                  <!-- 차수 -->
                  <td>{{ payment.paymentSeq }}차</td>
                  <!-- 청구일 -->
                  <td>{{ payment.requestDate }}</td>
                  <!-- 청구금액 -->
                  <td class="text-right">
                    {{ formatCurrency(payment.requestAmount) }}
                  </td>
                  <!-- 서명상태 -->
                  <td>
                    <span class="signature-status" :class="getSignatureStatusClass(payment.signatureStatus)">
                      {{ getSignatureStatusLabel(payment.signatureStatus) }}
                    </span>
                  </td>
                  <!-- 수금일 -->
                  <td>{{ payment.paymentDate || payment.paidDate || '-' }}</td>
                  <!-- 상태 -->
                  <td>
                    <span class="status-badge" :class="getPaymentStatusClass(payment.status)">
                      {{ getPaymentStatusLabel(payment.status) }}
                    </span>
                  </td>
                  <!-- PDF -->
                  <td>
                    <div v-if="!isSignatureCompleted(payment.signatureStatus)" class="pdf-actions">
                      <span class="signature-pending-badge">
                        <i class="fas fa-clock" />
                        서명 대기중
                      </span>
                    </div>
                    <div v-else class="pdf-actions">
                      <GuardedButton
                        class="btn-pdf-sm"
                        :blocked="!payment.baselineId"
                        :reason="BASELINE_MISSING_REASON"
                        title="공문(갑지)"
                        @click="viewCoverPdf(payment.baselineId)"
                      >
                        <i class="fas fa-file-pdf" />
                        공문
                      </GuardedButton>
                      <GuardedButton
                        class="btn-pdf-sm"
                        :blocked="!payment.baselineId"
                        :reason="BASELINE_MISSING_REASON"
                        title="납품확인서"
                        @click="viewConfirmationPdf(payment.baselineId)"
                      >
                        <i class="fas fa-file-pdf" />
                        납품확인서
                      </GuardedButton>
                      <GuardedButton
                        class="btn-pdf-sm btn-pdf-photo"
                        :blocked="!payment.baselineId"
                        :reason="BASELINE_MISSING_REASON"
                        title="사진대지"
                        @click="viewPhotoSheetPdf(payment.baselineId)"
                      >
                        <i class="fas fa-images" />
                        사진대지
                      </GuardedButton>
                      <GuardedButton
                        class="btn-pdf-sm"
                        :blocked="!payment.baselineId"
                        :reason="BASELINE_MISSING_REASON"
                        title="납품확인서·사진대지를 최신 양식으로 재생성"
                        @click="regenerateBaselinePdfs(payment.baselineId)"
                      >
                        <i class="fas fa-redo" />
                        재생성
                      </GuardedButton>
                    </div>
                  </td>
                  <!-- 수금확인 -->
                  <td>
                    <button
                      v-if="payment.status === 'APPROVED'"
                      class="btn-collection-confirm"
                      title="수금 확인"
                      @click="openCollectionConfirmModal(payment)"
                    >
                      <i class="fas fa-check-circle" />
                      수금확인
                    </button>
                    <span v-else-if="payment.status === 'PAID'" class="collection-completed">
                      <i class="fas fa-check" />
                      완료
                    </span>
                    <span v-else class="collection-pending">-</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- 자금 탭 -->
      <div v-show="activeTab === 'fund'" class="tab-content">
        <div class="fund-section">
          <!-- 자금 요약 카드 -->
          <div class="fund-summary-cards">
            <div class="fund-card">
              <div class="fund-card-icon" style="background: #dbeafe; color: #1d4ed8;">
                <i class="fas fa-file-invoice-dollar" />
              </div>
              <div class="fund-card-content">
                <div class="fund-card-label">
                  계약금액
                </div>
                <div class="fund-card-value">
                  {{ formatCurrency(fundSummary.totalContractAmount) }}
                </div>
              </div>
            </div>
            <div class="fund-card">
              <div class="fund-card-icon" style="background: #fef3c7; color: #d97706;">
                <i class="fas fa-hand-holding-usd" />
              </div>
              <div class="fund-card-content">
                <div class="fund-card-label">
                  선급금
                </div>
                <div class="fund-card-value">
                  {{ formatCurrency(fundSummary.advancePaymentAmount) }}
                </div>
              </div>
            </div>
            <div class="fund-card">
              <div class="fund-card-icon" style="background: #dcfce7; color: #16a34a;">
                <i class="fas fa-coins" />
              </div>
              <div class="fund-card-content">
                <div class="fund-card-label">
                  기성금 누계
                </div>
                <div class="fund-card-value">
                  {{ formatCurrency(fundSummary.progressPaymentTotal) }}
                </div>
              </div>
            </div>
            <div class="fund-card">
              <div class="fund-card-icon" style="background: #fee2e2; color: #dc2626;">
                <i class="fas fa-wallet" />
              </div>
              <div class="fund-card-content">
                <div class="fund-card-label">
                  잔금
                </div>
                <div class="fund-card-value">
                  {{ formatCurrency(fundSummary.remainingBalance) }}
                </div>
              </div>
            </div>
          </div>

          <!-- 자금 관리 상세 바로가기 -->
          <div class="fund-actions">
            <button class="btn-primary" @click="goToFundDetail">
              <i class="fas fa-external-link-alt" />
              자금 관리 상세보기
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 수금 확인 모달 -->
    <CollectionConfirmModal
      :is-open="showCollectionConfirmModal"
      payment-type="progress"
      :fund-id="fundSummary.fundId || 0"
      :payment-id="collectionPaymentId"
      :request-amount="collectionRequestAmount"
      @close="closeCollectionConfirmModal"
      @confirmed="handleCollectionConfirmed"
    />

    <!-- PDF 미리보기 모달 -->
    <PdfPreviewModal
      :show="showPdfModal"
      :pdf-url="currentPdfUrl"
      :file-name="currentPdfFileName"
      @close="showPdfModal = false"
    />

  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from '#imports'
import { orderService } from '~/services/order.service'
import { companyService } from '~/services/company.service'
import { baselineService } from '~/services/baseline.service'
import { fundService } from '~/services/fund.service'
import { formatNumber, formatCurrency } from '~/utils/format'
import type { OrderDetailResponse, SalesManagerCandidate, OrderSalesManagerUpdateResponse } from '~/types/order'
import type { CompanyInfoResponse } from '~/types/company'
import type { BaselineType, BaselineStatus, SignatureStatus } from '~/types/baseline'
import { SIGNATURE_STATUS_LABELS, SIGNATURE_STATUS_CLASSES } from '~/types/baseline'
import type { ProgressPaymentRequest, PaymentStatus } from '~/types/fund'
import FormSection from '~/components/admin/forms/FormSection.vue'
import FormField from '~/components/admin/forms/FormField.vue'
import AccordionSection from '~/components/admin/forms/AccordionSection.vue'
import CollectionConfirmModal from '~/components/fund/CollectionConfirmModal.vue'
import PdfPreviewModal from '~/components/admin/delivery/PdfPreviewModal.vue'
import { usePermission } from '~/composables/usePermission'
import { useFundStatusFormatters } from '~/composables/useFundStatusFormatters'
import GuideNotice from '~/components/ui/GuideNotice.vue'
import { getDeliveryDoneByOrderId, getQuantityHistory } from '~/services/delivery-done.service'
import SalesManagerPicker from '~/components/admin/order/SalesManagerPicker.vue'
import SalesManagerSettledWarningModal from '~/components/admin/order/SalesManagerSettledWarningModal.vue'

definePageMeta({
  layout: 'admin',
  pageTitle: '납품요구 수정'
})

const router = useRouter()
const route = useRoute()

/** 기성 차수가 없는 청구건이라 서류를 만들 수 없을 때의 안내 */
const BASELINE_MISSING_REASON =
  '이 기성 청구건에는 아직 기성 차수가 만들어지지 않아 서류를 만들 수 없습니다.\n'
  + '자금관리 > 기성금 탭에서 차수를 먼저 등록하세요.'
const orderId = computed(() => Number(route.params.id))

// 권한
const { canEdit, isFullAccess, currentRole } = usePermission()

// 자금 관련 상태 포맷터 (useFundStatusFormatters composable 사용)
const { getPaymentStatusClass, getPaymentStatusLabel, getSignatureStatusClass, getSignatureStatusLabel, isSignatureCompleted } = useFundStatusFormatters()

// 상태
const loading = ref(true)
const submitting = ref(false)
const orderData = ref<OrderDetailResponse | null>(null)
const items = ref<any[]>([])

// 분할납품요구서 정보(접힘) 헤더 요약: 납품요구번호 · 상태
const splitInfoSummary = computed(() => {
  const no = orderData.value?.deliveryRequestNo || '-'
  const status = getOrderStatusLabel(orderData.value?.status)
  return `${no} · ${status}`
})

// 탭 관련 상태
const activeTab = ref('info')
const tabs = computed(() => {
  const baseTabs: Array<{ id: string; label: string; icon: string; badge?: number | null }> = [
    { id: 'info', label: '기본정보', icon: 'fas fa-info-circle' }
  ]

  // 시스템관리자, 리드파워담당자만 기성/납품확인, 자금 탭 표시
  if (isFullAccess.value) {
    baseTabs.push(
      { id: 'baseline', label: '기성/납품확인', icon: 'fas fa-check-double', badge: progressPayments.value.length > 0 ? progressPayments.value.length : null },
      { id: 'fund', label: '자금', icon: 'fas fa-coins' }
    )
  }

  return baseTabs
})

// 회사 목록 (건설사/제조사 선택용)
const companies = ref<CompanyInfoResponse[]>([])

// 수정 가능한 폼 데이터 (OEM 제조사는 출하 등록 시 선택)
const formData = ref({
  siteManagerId: null as number | null, // deprecated
  builderCompanyId: null as number | null, // 건설사 ID
  builderCompany: '' // 건설사명
})

// 초기 건설사 ID (변경 감지용)
const initialBuilderCompanyId = ref<number | null>(null)

// 기성/납품확인 관련 상태 (자금관리와 동일한 API 사용)
const progressPayments = ref<ProgressPaymentRequest[]>([])

// 수금 확인 모달 상태
const showCollectionConfirmModal = ref(false)
const collectionPaymentId = ref(0)
const collectionRequestAmount = ref(0)

// PDF 모달 상태
const showPdfModal = ref(false)
const currentPdfUrl = ref('')
const currentPdfFileName = ref('')

// 자금 관련 상태
const fundSummary = ref({
  fundId: null as number | null,
  totalContractAmount: 0,
  advancePaymentAmount: 0,
  progressPaymentTotal: 0,
  remainingBalance: 0
})

// 기성 진행 현황 (자금관리와 동일한 로직)
const baselineProgress = computed(() => {
  const total = progressPayments.value.length
  const confirmed = progressPayments.value.filter((p: ProgressPaymentRequest) => p.status === 'PAID').length
  return { total, confirmed }
})

// 건설사 변경 여부 (저장 버튼 활성화 조건)
const hasBuilderChanged = computed(() => {
  return formData.value.builderCompanyId !== initialBuilderCompanyId.value
})

// 수량 합계 (부동소수점 오류 방지를 위해 toFixed 사용)
const totalQuantity = computed(() => {
  const sum = items.value.reduce((acc, item) => acc + (item.quantity || 0), 0)
  // 소수점 2자리까지만 표시하고 불필요한 0 제거
  return parseFloat(sum.toFixed(2))
})

// 규격에서 두께(mm) 숫자를 추출하여 정렬에 사용
const extractSpecThickness = (specification: string): number => {
  if (!specification) { return 9999 }
  // "NNN×NNN×NNNmm" 또는 "NNN*NNN*NNNmm" 패턴에서 마지막 숫자(두께) 추출
  const dimMatch = specification.match(/(\d+)\s*[×x*]\s*(\d+)\s*[×x*]\s*(\d+)\s*mm/i)
  if (dimMatch) { return parseInt(dimMatch[3], 10) }
  // "NNNmm" 패턴에서 숫자 추출
  const mmMatch = specification.match(/(\d+)\s*mm/i)
  if (mmMatch) { return parseInt(mmMatch[1], 10) }
  return 9999
}

// 대체 지정 해제 안내용 — 그 계약의 납품완료 ID (해제 이력이 있을 때만 값이 있다)
const allocReleaseDeliveryDoneId = ref<number | null>(null)

const loadAllocReleaseHint = async (baseOrderId: number) => {
  allocReleaseDeliveryDoneId.value = null
  try {
    const dd = await getDeliveryDoneByOrderId(baseOrderId)
    if (!dd?.deliveryDoneId) { return }
    const history = await getQuantityHistory(dd.deliveryDoneId)
    if (history.some(h => (h.changeReason || '').startsWith('대체 지정 해제'))) {
      allocReleaseDeliveryDoneId.value = dd.deliveryDoneId
    }
  } catch (error) {
    // 안내용이라 실패해도 화면은 그대로
    console.warn('대체 지정 해제 이력 확인 실패:', error)
  }
}

// 데이터 로드
const loadData = async () => {
  try {
    loading.value = true
    const data = await orderService.getOrderDetail(orderId.value)
    orderData.value = data

    // 품목 데이터 변환 (서버 응답 필드명에 맞게 매핑)
    const mappedItems = data.items.map((item: any) => ({
      productName: item.productName || item.itemNm, // 서버: productName
      specification: item.specification,
      unit: item.unit || item.unitCd, // 서버: unit
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      deliveryLocation: item.deliveryLocation,
      deliveryDeadline: item.deliveryDeadline,
      deliveryTerms: item.deliveryTerms
    }))

    // 규격(두께mm) 기준 오름차순 정렬
    mappedItems.sort((a: any, b: any) => extractSpecThickness(a.specification) - extractSpecThickness(b.specification))

    items.value = mappedItems

    // 건설사 정보 복원 (OEM 제조사는 출하 등록 시 선택)
    if (data.builderCompanyId) {
      formData.value.builderCompanyId = data.builderCompanyId
      formData.value.builderCompany = data.builderCompanyName || ''
      initialBuilderCompanyId.value = data.builderCompanyId // 초기값 저장
    }
    // 레거시 siteManagerId 호환
    if (data.siteManagerId && !data.builderCompanyId) {
      formData.value.siteManagerId = data.siteManagerId
      formData.value.builderCompany = data.builderCompanyName || ''
    }

    // 대체 지정 해제 이력 확인 (비차단) — 변경계약(-01)은 납품완료가 기준계약(-00)에 있으므로 부모 번호로 찾는다
    loadAllocReleaseHint((data as any).parentOrderId ?? orderId.value)
  } catch (error) {
    console.error('납품요구 정보 조회 실패:', error)
  } finally {
    loading.value = false
  }
}

// 회사 목록 조회
const loadCompanies = async () => {
  try {
    // ★ 건설사·리드파워만 (2026-11-02) — 전체(설계사무소 2만 4천여 곳)를 <select> 로 그리면 화면이 멈춘다
    companies.value = await companyService.getBuilderCompanies()
  } catch (error) {
    console.error('회사 목록 조회 실패:', error)
  }
}

// 건설사 선택지 — 이미 연결된 건설사가 위 목록(건설사·리드파워)에 없으면 그 회사도 넣어 선택값이 사라지지 않게
const builderOptions = computed(() => {
  const id = formData.value.builderCompanyId
  if (id == null || companies.value.some(c => c.id === id)) {
    return companies.value
  }
  return [{ id, companyName: formData.value.builderCompany || `(회사 #${id})` } as CompanyInfoResponse, ...companies.value]
})

// 건설사 선택 핸들러
const handleBuilderChange = () => {
  const selected = companies.value.find(c => c.id === formData.value.builderCompanyId)
  formData.value.builderCompany = selected?.companyName || ''
}

// ── 영업 담당자 지정 (전용 API — 발주 [저장]과 분리) ──
// 서버(SecurityConfig·서비스)와 같은 선: 시스템관리자·리드파워 담당자만
// isFullAccess 는 SYSTEM_ADMIN 만 참이라(리드파워는 메뉴권한 따름) 역할로 직접 판정한다
const canAssignSales = computed(() => ['SYSTEM_ADMIN', 'LEADPOWER_MANAGER'].includes(currentRole.value ?? ''))
const salesSaving = ref(false)
const salesSaveMessage = ref('')
const salesSaveMessageTone = ref<'ok' | 'error'>('ok')
let salesMsgTimer: ReturnType<typeof setTimeout> | null = null

const showSalesMessage = (text: string, tone: 'ok' | 'error') => {
  salesSaveMessage.value = text
  salesSaveMessageTone.value = tone
  if (salesMsgTimer) { clearTimeout(salesMsgTimer) }
  // 성공 안내는 잠깐 보이고 사라진다(토스트처럼). 오류는 남겨 둔다
  if (tone === 'ok') {
    salesMsgTimer = setTimeout(() => { salesSaveMessage.value = '' }, 4000)
  }
}

const assignSalesManager = async (candidate: SalesManagerCandidate | null) => {
  if (!orderData.value || salesSaving.value) { return }
  const nextId = candidate?.userId ?? null
  if (nextId === (orderData.value.salesId ?? null)) { return }
  if (!candidate && !confirm('영업 담당자 지정을 해제할까요?\n계약 묶음 전체가 «미지정»이 되어 영업 화면에서 보이지 않게 됩니다.')) {
    return
  }
  await saveSalesManager(candidate, false)
}

// 커미션 정산 경고 — 서버가 needsConfirm 을 돌려주면 모달로 확인받고 confirmSettled=true 로 다시 저장
const settledWarning = ref<OrderSalesManagerUpdateResponse | null>(null)
const settledPendingCandidate = ref<SalesManagerCandidate | null>(null)
const settledTargetLabel = computed(() => {
  const c = settledPendingCandidate.value
  return c ? `${c.userName}${c.agencyMember && c.companyName ? ` (${c.companyName})` : ''}` : null
})

const confirmSettledSalesManager = async () => {
  await saveSalesManager(settledPendingCandidate.value, true)
}

const cancelSettledSalesManager = () => {
  settledWarning.value = null
  settledPendingCandidate.value = null
  showSalesMessage('영업 담당자 변경을 취소했습니다 — 바뀐 것은 없습니다.', 'ok')
}

const saveSalesManager = async (candidate: SalesManagerCandidate | null, confirmSettled: boolean) => {
  if (!orderData.value || salesSaving.value) { return }
  salesSaving.value = true
  try {
    const res = await orderService.updateSalesManager({
      orderIds: [orderData.value.orderId],
      salesId: candidate?.userId ?? null,
      confirmSettled
    })
    if (res.needsConfirm) {
      // 아무것도 바뀌지 않았다 — 경고 모달을 띄우고 사용자 확인을 기다린다
      settledPendingCandidate.value = candidate
      settledWarning.value = res
      return
    }
    settledWarning.value = null
    settledPendingCandidate.value = null
    orderData.value.salesId = res.salesId
    orderData.value.salesName = res.salesName
    orderData.value.salesAgencyName = res.salesAgencyName
    const who = res.salesName
      ? `${res.salesName}${res.salesAgencyName ? ` (${res.salesAgencyName})` : ''}`
      : '미지정'
    const scope = res.orderIds.length > 1 ? ` — 계약 묶음 ${res.orderIds.length}건 (${res.deliveryRequestNos.join(', ')})` : ''
    showSalesMessage(`영업 담당자를 «${who}»(으)로 저장했습니다${scope}`, 'ok')
  } catch (error: any) {
    settledWarning.value = null
    settledPendingCandidate.value = null
    console.error('영업 담당자 지정 실패:', error)
    showSalesMessage(error?.message || '영업 담당자 지정에 실패했습니다.', 'error')
  } finally {
    salesSaving.value = false
  }
}

// 저장
const handleSave = async () => {
  if (submitting.value) { return }

  // OEM 제조사 선택은 선택사항 (출하 등록 시 선택)
  // 필수 검사 제거됨

  try {
    submitting.value = true

    // ⚠ salesId(영업 담당자)는 보내지 않는다 — 전용 API(assignSalesManager)로만 바꾼다. 서버도 무시한다
    const updateData = {
      contractId: orderData.value!.contractId,
      contractDate: orderData.value!.contractDate,
      preNotificationNo: orderData.value!.preNotificationNo || '',
      deliveryRequestNo: orderData.value!.deliveryRequestNo || '',
      client: orderData.value!.client,
      clientManagerName: orderData.value!.clientManagerName || '',
      clientNo: orderData.value!.clientNo || '',
      clientPostalCode: orderData.value!.clientPostalCode || '',
      clientAddress: orderData.value!.clientAddress || '',
      clientPhoneNumber: orderData.value!.clientPhoneNumber || '',
      clientFaxNumber: orderData.value!.clientFaxNumber || '',
      naraJangteoNo: orderData.value!.naraJangteoNo || '',
      warrantyPeriod: orderData.value!.warrantyPeriod || '',
      paymentMethod: orderData.value!.paymentMethod || '',
      deliveryRequestDate: orderData.value!.deliveryRequestDate,
      projectName: orderData.value!.projectName,
      itemTotalAmount: String(orderData.value!.itemTotalAmount),
      commission: String(orderData.value!.commission),
      totalAmount: String(orderData.value!.totalAmount),
      partialDelivery: orderData.value!.partialDelivery || '',
      inspectionAgency: orderData.value!.inspectionAgency || '',
      acceptanceAgency: orderData.value!.acceptanceAgency || '',
      siteManagerId: formData.value.siteManagerId,
      builderCompanyId: formData.value.builderCompanyId,
      builderCompanyName: formData.value.builderCompany || null,
      // OEM 제조사는 출하 등록 시 선택 (납품요구에서 제거됨)
      oemCompanyId: null,
      oemCompany: null,
      items: orderData.value!.items.map((item: any, index: number) => ({
        itemOrder: index + 1,
        skuId: item.skuId,
        itemId: item.itemId,
        itemName: item.productName || item.itemNm,
        skuName: item.skuNm,
        name: item.productName || item.itemNm,
        specification: item.specification,
        unit: item.unit || item.unitCd || '',
        unitPrice: String(item.unitPrice),
        quantity: Number(item.quantity),
        totalAmount: String(item.unitPrice * item.quantity),
        deliveryLocation: item.deliveryLocation || '',
        deliveryDeadline: item.deliveryDeadline || '',
        deliveryTerms: item.deliveryTerms || ''
      }))
    }

    const formDataToSend = new FormData()
    const orderBlob = new Blob([JSON.stringify(updateData)], {
      type: 'application/json'
    })
    formDataToSend.append('order', orderBlob)

    await orderService.updateOrder(orderId.value, formDataToSend)
    alert('납품요구가 수정되었습니다.')
    goBack()
  } catch (error) {
    console.error('납품요구 수정 실패:', error)
    alert('납품요구 수정에 실패했습니다.')
  } finally {
    submitting.value = false
  }
}

// 목록으로 이동 (이전 페이지 번호 유지)
const goBack = () => {
  const returnPage = route.query.returnPage
  if (returnPage) {
    router.push({ path: '/admin/order/list', query: { page: returnPage as string } })
  } else {
    router.push('/admin/order/list')
  }
}

// 원본 발주서 PDF 미리보기 (새 탭)
const pdfLoading = ref(false)
const openOriginalPdf = async () => {
  if (!orderId.value || isNaN(orderId.value)) { return }
  try {
    pdfLoading.value = true
    await orderService.openOriginalPdf(orderId.value)
  } catch (error: any) {
    alert(error?.message || '원본 PDF 를 여는 중 오류가 발생했습니다.')
  } finally {
    pdfLoading.value = false
  }
}

// 기성금 데이터 로드 (자금관리와 동일한 API 사용)
const loadProgressPayments = async () => {
  try {
    if (!fundSummary.value.fundId) { return }
    const response = await fundService.getPayments(fundSummary.value.fundId)
    progressPayments.value = response.content || []
  } catch (error) {
    console.error('기성금 이력 조회 실패:', error)
  }
}

// 자금 요약 데이터 로드
const loadFundSummary = async () => {
  try {
    const data = await fundService.getFundByOrderId(orderId.value)
    if (data) {
      // Fund 타입 필드명 매핑
      // contractTotalAmount → totalContractAmount (표시용)
      // balanceAmount → remainingBalance (표시용)
      fundSummary.value = {
        fundId: data.fundId,
        totalContractAmount: data.contractTotalAmount || 0,
        advancePaymentAmount: data.advancePaymentAmount || 0,
        progressPaymentTotal: data.progressPaymentTotal || 0,
        remainingBalance: data.balanceAmount || 0
      }
    }
  } catch (error) {
    console.error('자금 요약 조회 실패:', error)
  }
}

// 자금 관련 헬퍼 함수는 useFundStatusFormatters composable에서 가져옴

// 주문 상태 헬퍼 함수
const getOrderStatusClass = (status?: string): string => {
  if (!status) { return 'status-pending' }
  switch (status) {
    case 'PENDING':
      return 'status-pending'
    case 'IN_PROGRESS':
      return 'status-in-progress'
    case 'PENDING_SIGNATURE':
      return 'status-pending-signature'
    case 'COMPLETED':
      return 'status-completed'
    default:
      return 'status-pending'
  }
}

const getOrderStatusLabel = (status?: string): string => {
  if (!status) { return '대기' }
  switch (status) {
    case 'PENDING':
      return '대기'
    case 'IN_PROGRESS':
      return '진행중'
    case 'PENDING_SIGNATURE':
      return '서명대기'
    case 'COMPLETED':
      return '완료'
    default:
      return '대기'
  }
}

// PDF 보기 - 갑지(공문). 수신자명 즉석 입력(입력 시 발주에 저장).
const viewCoverPdf = (baselineId: number) => {
  const defaultRecipient = orderData.value?.recipientName
    || (orderData.value?.client ? `${orderData.value.client} 분임재무관 귀하` : '')
  const input = window.prompt('공문 수신자명 (입력하면 발주에 저장됩니다)', defaultRecipient)
  if (input === null) { return } // 취소
  let url = baselineService.getCoverPdfUrl(baselineId)
  if (input.trim()) {
    url += `?recipientName=${encodeURIComponent(input.trim())}`
  }
  currentPdfUrl.value = url
  currentPdfFileName.value = `공문_${baselineId}.pdf`
  showPdfModal.value = true
}

// PDF 보기 - 납품확인서 (캐시버스터로 재생성 직후 최신본 보장)
const viewConfirmationPdf = (baselineId: number) => {
  currentPdfUrl.value = `${baselineService.getConfirmationPdfUrl(baselineId)}?_t=${Date.now()}`
  currentPdfFileName.value = `납품확인서_${baselineId}.pdf`
  showPdfModal.value = true
}

// 기성청구 PDF 재생성 - 최신 양식(gov)으로 납품확인서·사진대지 다시 생성
const regenerateBaselinePdfs = async (baselineId: number) => {
  if (!window.confirm('납품확인서·사진대지를 최신 양식으로 다시 생성합니다. 진행할까요?')) { return }
  try {
    await baselineService.generatePdfs(baselineId)
    alert('재생성이 완료되었습니다. 납품확인서를 다시 확인하세요.')
    viewConfirmationPdf(baselineId)
  } catch (error) {
    console.error('기성청구 PDF 재생성 실패:', error)
    alert('PDF 재생성에 실패했습니다.')
  }
}

// PDF 보기 - 사진대지
const viewPhotoSheetPdf = (baselineId: number) => {
  currentPdfUrl.value = baselineService.getPhotoSheetPdfUrl(baselineId)
  currentPdfFileName.value = `사진대지_${baselineId}.pdf`
  showPdfModal.value = true
}

// 수금확인 모달 열기 (자금관리와 동일한 타입 사용)
const openCollectionConfirmModal = (payment: ProgressPaymentRequest) => {
  collectionPaymentId.value = payment.requestId || payment.paymentId || 0
  collectionRequestAmount.value = payment.requestAmount || payment.amount || 0
  showCollectionConfirmModal.value = true
}

// 수금확인 모달 닫기
const closeCollectionConfirmModal = () => {
  showCollectionConfirmModal.value = false
}

// 수금 확인 처리
const handleCollectionConfirmed = async (data: any) => {
  try {
    await fundService.confirmPayment(fundSummary.value.fundId!, collectionPaymentId.value, {
      paidAmount: data.paidAmount,
      paymentDate: data.paymentDate,
      bankAccount: data.bankAccount,
      remarks: data.remarks
    })
    await loadProgressPayments()
    closeCollectionConfirmModal()
  } catch (error) {
    console.error('수금 확인 처리 실패:', error)
    alert('수금 확인 처리 중 오류가 발생했습니다.')
  }
}

// 자금 관리 상세 이동
const goToFundDetail = () => {
  if (fundSummary.value.fundId) {
    router.push(`/admin/funds/${fundSummary.value.fundId}`)
  } else {
    alert('연결된 자금 정보가 없습니다.')
  }
}

// 컴포넌트 마운트
onMounted(async () => {
  await Promise.all([loadData(), loadCompanies(), loadFundSummary()])
  // fundSummary 로드 후 기성금 데이터 로드 (fundId 필요)
  if (fundSummary.value.fundId) {
    await loadProgressPayments()
  }
})
</script>

<style>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/admin-forms.css';
@import '@/assets/css/admin-buttons.css';
@import '@/assets/css/admin-tables.css';
@import '@/assets/css/admin-tabs.css';

/*
 * Common styles managed by:
 * - admin-edit-register.css: content-section, items-table, summary-info, amount-group, amount-display, form-actions
 * - admin-forms.css: form-input-*, info-group, info-grid, grid-5
 * - admin-common.css: empty-row
 */

/* 분할납품요구서 정보(아코디언) 내부 2열 그리드 — FormSection.form-grid 대체 */
.split-info-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.5rem;
}
@media (max-width: 768px) {
  .split-info-grid {
    grid-template-columns: 1fr;
  }
}

/* Page-specific: Order edit page wrapper */
.order-edit {
  padding: 0;
  margin-bottom: 0;
}

/* 대체 지정 해제 안내 (납품 목록 위) */
.alloc-release-guide {
  margin-top: 1.5rem;
}

.alloc-release-path {
  margin: 0 0 0.5rem;
  line-height: 1.7;
}

.alloc-release-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 36px;
  padding: 0.35rem 0.85rem;
  border: 1px solid #93c5fd;
  border-radius: 6px;
  background: #fff;
  color: #1d4ed8;
  font-size: 0.85rem;
  font-weight: 600;
  text-decoration: none;
}

.alloc-release-link:hover {
  background: #eff6ff;
}

/* 납품 목록 테이블 셀 간격 축소 */
.order-edit .items-table th,
.order-edit .items-table td {
  padding: 0.375rem 0.25rem;
}

.order-edit .items-table input {
  padding: 0.375rem 0.25rem;
}

/* 탭 네비게이션 (admin-tabs.css override) */
.tab-navigation {
  background: white;
  border-radius: 8px 8px 0 0;
  margin-bottom: 0;
}

.tab-content {
  background: white;
  border-radius: 0 0 8px 8px;
}

/* 기성/납품확인 탭 */
.baseline-section {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.progress-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  background: #f0f9ff;
  border-radius: 8px;
}

.progress-info {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: #0369a1;
}

.progress-info i {
  font-size: 1.25rem;
}

.progress-info strong {
  color: #075985;
}

/* 기성 유형 배지 */
.baseline-type-badge {
  display: inline-block;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 500;
}

.type-progress {
  background: #dbeafe;
  color: #1d4ed8;
}

.type-final {
  background: #dcfce7;
  color: #166534;
}

/* 상태 배지는 admin-common.css에서 관리 */

/* 데이터 테이블은 admin-tables.css에서 관리 */
.text-muted {
  color: #9ca3af;
}

.btn-download-sm {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.375rem 0.75rem;
  background: #dc2626;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 0.75rem;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-download-sm:hover {
  background: #b91c1c;
}

/* 자금 탭 */
.fund-section {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.fund-summary-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1rem;
}

.fund-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.25rem;
  background: #f9fafb;
  border-radius: 8px;
}

.fund-card-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 10px;
  font-size: 1.25rem;
}

.fund-card-content {
  flex: 1;
}

.fund-card-label {
  font-size: 0.75rem;
  color: #6b7280;
  margin-bottom: 0.25rem;
}

.fund-card-value {
  font-size: 1.125rem;
  font-weight: 700;
  color: #1f2937;
}

.fund-actions {
  display: flex;
  justify-content: flex-end;
}

/* 반응형 */
@media (max-width: 1024px) {
  .fund-summary-cards {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .fund-summary-cards {
    grid-template-columns: 1fr;
  }

  .progress-summary {
    flex-direction: column;
    gap: 1rem;
    align-items: flex-start;
  }
}

/* 주문 상태 배지 (page-specific) */
.status-in-progress {
  background: #dbeafe;
  color: #1d4ed8;
}

.status-pending-signature {
  background: #fef3c7;
  color: #d97706;
}

.status-completed {
  background: #d1fae5;
  color: #059669;
}

/* 이전 납품요구번호 안내 — 전역 <style> 이라 이 화면 전용 이름을 쓴다 */
.order-prev-no-banner {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 0.9rem;
  margin-bottom: 0.75rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-left: 3px solid #f59e0b;
  border-radius: 0.375rem;
  font-size: 0.85rem;
  color: #475569;
}

.order-prev-no-banner strong {
  color: #1e293b;
}

/* 영업 담당자 (2026-09-30) — 전역 <style> 이라 이 화면 전용 이름을 쓴다 */
.order-edit .sales-manager-group {
  margin-top: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.order-edit .sm-guide-list {
  margin: 0;
  padding-left: 1.125rem;
  font-size: 0.8125rem;
  line-height: 1.6;
}

.order-edit .sm-save-msg {
  margin: 0;
  font-size: 0.8125rem;
}

.order-edit .sm-save-msg.ok {
  color: #047857;
}

.order-edit .sm-save-msg.error {
  color: #b91c1c;
}
</style>
