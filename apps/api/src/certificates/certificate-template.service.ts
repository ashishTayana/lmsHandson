import { Injectable, Logger } from '@nestjs/common'
import * as puppeteer from 'puppeteer'
import { CertificateData } from '@orion/types'

@Injectable()
export class CertificateTemplateService {
  private readonly logger = new Logger(CertificateTemplateService.name)

  /**
   * Generate certificate PDF from template
   */
  async generateCertificatePDF(certificateData: CertificateData): Promise<Buffer> {
    this.logger.log(`Generating certificate PDF for ${certificateData.serialNumber}`)

    const html = this.generateCertificateHTML(certificateData)
    
    let browser: puppeteer.Browser | null = null
    try {
      browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
      })

      const page = await browser.newPage()
      await page.setContent(html, { waitUntil: 'networkidle0' })
      
      // Set page format for certificate
      const pdfBuffer = await page.pdf({
        format: 'A4',
        landscape: true,
        printBackground: true,
        margin: {
          top: '0.5in',
          right: '0.5in',
          bottom: '0.5in',
          left: '0.5in'
        }
      })

      this.logger.log(`Successfully generated PDF for certificate ${certificateData.serialNumber}`)
      return Buffer.from(pdfBuffer)

    } catch (error) {
      this.logger.error(`Failed to generate PDF for certificate ${certificateData.serialNumber}:`, error)
      throw error
    } finally {
      if (browser) {
        await browser.close()
      }
    }
  }

  /**
   * Generate HTML template for certificate
   */
  private generateCertificateHTML(data: CertificateData): string {
    const formattedCompletionDate = new Date(data.completionDate).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })

    const formattedIssuedDate = new Date(data.issuedDate).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })

    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Certificate of Completion</title>
        <style>
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }

            body {
                font-family: 'Times New Roman', serif;
                background: linear-gradient(45deg, #f8faff 0%, #ffffff 100%);
                width: 100%;
                height: 100vh;
                display: flex;
                justify-content: center;
                align-items: center;
            }

            .certificate {
                width: 90%;
                max-width: 800px;
                background: white;
                border: 12px solid #1e293b;
                border-image: linear-gradient(45deg, #1e293b, #00D1FF, #1e293b) 1;
                box-shadow: 0 20px 50px rgba(0, 0, 0, 0.15);
                position: relative;
                padding: 60px 80px;
                text-align: center;
            }

            .certificate::before {
                content: '';
                position: absolute;
                top: 20px;
                left: 20px;
                right: 20px;
                bottom: 20px;
                border: 2px solid #00D1FF;
                border-radius: 8px;
                z-index: -1;
            }

            .header {
                margin-bottom: 40px;
            }

            .logo {
                font-size: 32px;
                font-weight: bold;
                color: #00D1FF;
                margin-bottom: 10px;
                letter-spacing: 2px;
            }

            .organization {
                font-size: 24px;
                color: #1e293b;
                margin-bottom: 30px;
                font-weight: 500;
            }

            .certificate-title {
                font-size: 36px;
                color: #1e293b;
                margin-bottom: 20px;
                font-weight: bold;
                text-transform: uppercase;
                letter-spacing: 3px;
            }

            .subtitle {
                font-size: 16px;
                color: #64748b;
                margin-bottom: 40px;
            }

            .recipient-section {
                margin: 50px 0;
            }

            .presented-to {
                font-size: 18px;
                color: #64748b;
                margin-bottom: 15px;
            }

            .recipient-name {
                font-size: 42px;
                color: #1e293b;
                font-weight: bold;
                margin-bottom: 30px;
                border-bottom: 3px solid #00D1FF;
                display: inline-block;
                padding-bottom: 10px;
                min-width: 400px;
            }

            .completion-text {
                font-size: 18px;
                color: #1e293b;
                margin-bottom: 15px;
                line-height: 1.6;
            }

            .course-title {
                font-size: 28px;
                color: #00D1FF;
                font-weight: bold;
                margin: 20px 0;
                font-style: italic;
            }

            .date-section {
                margin: 40px 0;
                display: flex;
                justify-content: center;
                gap: 60px;
            }

            .date-item {
                text-align: center;
            }

            .date-label {
                font-size: 14px;
                color: #64748b;
                margin-bottom: 8px;
                text-transform: uppercase;
                letter-spacing: 1px;
            }

            .date-value {
                font-size: 16px;
                color: #1e293b;
                font-weight: bold;
                border-bottom: 1px solid #cbd5e1;
                padding-bottom: 5px;
                min-width: 150px;
                display: inline-block;
            }

            .footer {
                margin-top: 50px;
                display: flex;
                justify-content: space-between;
                align-items: end;
            }

            .signature-section {
                text-align: center;
                flex: 1;
            }

            .signature-line {
                width: 200px;
                height: 2px;
                background: #cbd5e1;
                margin: 40px auto 10px;
            }

            .signature-title {
                font-size: 14px;
                color: #64748b;
                font-weight: bold;
            }

            .serial-section {
                text-align: right;
            }

            .serial-label {
                font-size: 12px;
                color: #64748b;
                margin-bottom: 5px;
            }

            .serial-number {
                font-size: 16px;
                color: #1e293b;
                font-weight: bold;
                font-family: 'Courier New', monospace;
            }

            .verification-note {
                margin-top: 30px;
                font-size: 12px;
                color: #94a3b8;
                text-align: center;
            }

            /* Decorative elements */
            .corner-decoration {
                position: absolute;
                width: 60px;
                height: 60px;
                border: 3px solid #00D1FF;
            }

            .top-left {
                top: 35px;
                left: 35px;
                border-right: none;
                border-bottom: none;
            }

            .top-right {
                top: 35px;
                right: 35px;
                border-left: none;
                border-bottom: none;
            }

            .bottom-left {
                bottom: 35px;
                left: 35px;
                border-right: none;
                border-top: none;
            }

            .bottom-right {
                bottom: 35px;
                right: 35px;
                border-left: none;
                border-top: none;
            }

            .seal {
                position: absolute;
                top: 30px;
                right: 30px;
                width: 80px;
                height: 80px;
                border-radius: 50%;
                background: linear-gradient(45deg, #00D1FF, #1e293b);
                display: flex;
                align-items: center;
                justify-content: center;
                color: white;
                font-size: 12px;
                font-weight: bold;
                text-align: center;
                z-index: 10;
            }

            @media print {
                body {
                    background: white;
                }
                
                .certificate {
                    box-shadow: none;
                    border: 8px solid #1e293b;
                }
            }
        </style>
    </head>
    <body>
        <div class="certificate">
            <!-- Decorative corners -->
            <div class="corner-decoration top-left"></div>
            <div class="corner-decoration top-right"></div>
            <div class="corner-decoration bottom-left"></div>
            <div class="corner-decoration bottom-right"></div>
            
            <!-- Official seal -->
            <div class="seal">
                OFFICIAL<br>SEAL
            </div>
            
            <div class="header">
                <div class="logo">TAYANA</div>
                <div class="organization">${data.organizationName}</div>
            </div>
            
            <div class="certificate-title">Certificate of Completion</div>
            <div class="subtitle">This is to certify that</div>
            
            <div class="recipient-section">
                <div class="presented-to">This certificate is presented to</div>
                <div class="recipient-name">${data.recipientName}</div>
                
                <div class="completion-text">
                    for successfully completing the course
                </div>
                <div class="course-title">"${data.courseTitle}"</div>
                <div class="completion-text">
                    demonstrating dedication, skill, and commitment to learning excellence.
                </div>
            </div>
            
            <div class="date-section">
                <div class="date-item">
                    <div class="date-label">Course Completed</div>
                    <div class="date-value">${formattedCompletionDate}</div>
                </div>
                <div class="date-item">
                    <div class="date-label">Certificate Issued</div>
                    <div class="date-value">${formattedIssuedDate}</div>
                </div>
            </div>
            
            <div class="footer">
                <div class="signature-section">
                    <div class="signature-line"></div>
                    <div class="signature-title">Course Director</div>
                </div>
                
                <div class="signature-section">
                    <div class="signature-line"></div>
                    <div class="signature-title">Academic Dean</div>
                </div>
                
                <div class="serial-section">
                    <div class="serial-label">Certificate ID</div>
                    <div class="serial-number">${data.serialNumber}</div>
                </div>
            </div>
            
            <div class="verification-note">
                This certificate can be verified at: tayana-academy.com/verify/${data.serialNumber}
            </div>
        </div>
    </body>
    </html>
    `
  }
}