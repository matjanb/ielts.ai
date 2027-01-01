import { LegalPage } from '@/components/sections/LegalPage'
import { SITE_URL } from '@/lib/siteUrl'

export const metadata = {
  title: 'Refund Policy · ielts.camp',
  description: 'When and how ielts.camp refunds a subscription payment.',
  alternates: { canonical: `${SITE_URL}/refund` },
}

export default function RefundPolicyPage() {
  return (
    <LegalPage
      summary
      title="Refund Policy"
      updated="1 January 2027"
      intro="This Refund Policy explains when refunds may be available for subscriptions purchased through IELTS Camp. By purchasing a subscription, you agree to this policy."
      sections={[
        {
          heading: 'General Policy',
          body: (
            <>
              IELTS Camp provides immediate access to digital educational
              services, including AI-powered feedback, practice tests, study
              tools, and premium learning features.
              <br />
              <br />
              <strong>7-day refund on your first payment.</strong>{' '}
              If IELTS Camp
              isn&apos;t right for you, you can request a full refund of your
              first paid subscription within seven (7) days of the purchase
              date, for any reason.
              <br />
              <br />
              <strong>14 days for buyers in the EU, the EEA, Switzerland and the
              United Kingdom.</strong>{' '}
              If you bought your subscription in the European Union, the
              European Economic Area, Switzerland or the United Kingdom, you
              can request a full refund of your first paid subscription within
              fourteen (14) days of the purchase date, for any reason.
              <br />
              <br />
              Renewal payments are non-refundable, except where required by
              applicable law or as expressly stated in this policy. Please cancel
              before your renewal date if you don&apos;t wish to continue.
            </>
          ),
        },
        {
          heading: 'Subscription Billing',
          body: (
            <>
              Subscription plans may be offered on a monthly, quarterly, or
              annual basis. By purchasing a subscription, you authorize the
              recurring charges associated with your selected plan.
              <br />
              <br />
              Subscription fees are charged in advance for each billing period
              and remain active until canceled.
            </>
          ),
        },
        {
          heading: 'Cancellation',
          body: (
            <>
              You may cancel your subscription at any time through the customer
              billing portal provided by Paddle.
              <br />
              <br />
              Cancellation prevents future renewals but does not automatically
              entitle you to a refund for the current billing period.
              <br />
              <br />
              After cancellation, you will continue to have access to premium
              features until the end of your current paid subscription period.
            </>
          ),
        },
        {
          heading: 'Account Deletion',
          body: (
            <>
              Deleting your account immediately cancels your subscription, so you will not
              be charged again. Any remaining paid time ends with the account.
              <br />
              <br />
              Deleting your account is not a refund request. If you are within the refund
              window below, request your refund before you delete the account.
            </>
          ),
        },
        {
          heading: 'Refund Eligibility',
          body: (
            <>
              You are eligible for a refund in the following cases:
              <ul className="list-disc pl-6 mt-3 space-y-2">
                <li>
                  Your first paid subscription, if requested within 7 days of
                  the purchase date (no reason required).
                </li>
                <li>
                  Your first paid subscription, if you bought it in the
                  European Union, the European Economic Area, Switzerland or
                  the United Kingdom and request the refund within 14 days of
                  the purchase date (no reason required).
                </li>
                <li>Duplicate or accidental charges.</li>
                <li>
                  Billing errors caused by technical issues within our systems.
                </li>
                <li>
                  Unauthorized purchases where evidence reasonably supports the
                  claim.
                </li>
                <li>
                  Cases where applicable consumer protection laws require a
                  refund.
                </li>
              </ul>
            </>
          ),
        },
        {
          heading: 'Non-Refundable Situations',
          body: (
            <>
              Outside the 7-day first-payment window (14 days for buyers in the
              European Union, the European Economic Area, Switzerland and the
              United Kingdom), refunds will generally not be issued for:
              <ul className="list-disc pl-6 mt-3 space-y-2">
                <li>Failure to use the subscription after purchase.</li>
                <li>
                  Dissatisfaction with examination results or learning outcomes.
                </li>
                <li>
                  Changes in personal circumstances or study plans.
                </li>
                <li>
                  Forgetting to cancel before a subscription renewal date.
                </li>
                <li>
                  Temporary service interruptions caused by factors outside our
                  reasonable control.
                </li>
                <li>
                  AI-generated feedback or score estimates that differ from
                  expectations.
                </li>
              </ul>
            </>
          ),
        },
        {
          heading: 'Additional Features and Services',
          body: (
            <>
              Additional features, upgrades, or one-time purchases are subject to the
              same refund conditions as the main transaction unless local law requires
              otherwise.
            </>
          ),
        },
        {
          heading: 'Free Trial Users',
          body: (
            <>
              Where a free trial is offered, users are encouraged to evaluate
              the platform during the trial period before purchasing a
              subscription. This does not affect the 7-day refund on your first
              payment, or the 14-day period for buyers in the European Union,
              the European Economic Area, Switzerland and the United Kingdom.
            </>
          ),
        },
        {
          heading: 'How to Request a Refund',
          body: (
            <>
              To use the first-payment refund, email us within seven (7) days
              of the purchase date, or within fourteen (14) days if you bought
              your subscription in the European Union, the European Economic
              Area, Switzerland or the United Kingdom. For duplicate, erroneous or
              unauthorized charges, contact us as soon as you notice them. Where
              applicable law gives you a longer period, that period applies.
              <br />
              <br />
              When submitting a request, please include:
              <ul className="list-disc pl-6 mt-3 space-y-2">
                <li>The email address associated with your account.</li>
                <li>The date of purchase.</li>
                <li>
                  Any relevant documentation supporting the request.
                </li>
              </ul>
            </>
          ),
        },
        {
          heading: 'Processing of Refunds',
          body: (
            <>
              Approved refunds will generally be issued to the original payment
              method used for the purchase.
              <br />
              <br />
              Processing times may vary depending on your payment provider,
              financial institution, and geographic location.
            </>
          ),
        },
        {
          heading: 'Paddle Payments',
          body: (
            <>
              Payments are processed by Paddle, our Merchant of Record. Certain
              refund requests may be handled directly through Paddle&apos;s billing
              systems and procedures.
              <br />
              <br />
              Where applicable, Paddle&apos;s payment and refund requirements may
              apply in addition to this policy.
            </>
          ),
        },
        {
          heading: 'Chargebacks and Payment Disputes',
          body: (
            <>
              We encourage users to contact us before initiating a chargeback or
              payment dispute.
              <br />
              <br />
              If a chargeback is initiated, access to IELTS.CAMP may be temporarily
              suspended while the matter is reviewed. This does not affect your legal
              right to dispute unauthorized transactions.
            </>
          ),
        },
        {
          heading: 'Changes to This Policy',
          body: (
            <>
              We may update this Policy from time to time.
              <br />
              <br />
              The version of the Policy in effect on the date of your purchase will govern
              that transaction. We recommend saving a copy of this Policy for your records.
            </>
          ),
        },
        {
          heading: 'Contact Information',
          body: (
            <>
              For all refund-related inquiries, please contact us:
              <br />
              <br />
              IELTS.CAMP
              <br />
              Email:{' '}
              <a href="mailto:support@ielts.camp" style={{ color: 'var(--accent)', textDecoration: 'none' }}>support@ielts.camp</a>
              <br />
              Website:{' '}
              <a href="https://ielts.camp" style={{ color: 'var(--accent)', textDecoration: 'none' }}>https://ielts.camp</a>
            </>
          ),
        },
      ]}
    />
  )
}

