"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { FileText, Download, PrinterIcon as Print, Share } from "lucide-react"
import { toast } from "sonner"
import type { Order } from "@/pages/Dashboard"
import logo from '../logo.png'

interface ReceiptGeneratorProps {
  order: Order
  trigger?: React.ReactNode
  title?: string
  currentUser?: any
  companyInfo?: {
    name: string
    logo?: string
    address: string
    phone: string
    email: string
    website?: string
  }
}

const ReceiptGenerator = ({ order, trigger, title = "Generate Receipt", currentUser, companyInfo }: ReceiptGeneratorProps) => {
  const [isOpen, setIsOpen] = useState(false)

  // Default company info
  const defaultCompanyInfo = {
    name: "JustHome Store",
    logo: logo,
    address: "123 Business Street, Lagos, Nigeria",
    phone: "+234 123 456 7890",
    email: "info@justhome.com",
    website: "www.justhome.com",
    ...companyInfo
  }

  const [showDownloadDialog, setShowDownloadDialog] = useState(false)



  const generatePDFReceipt = () => {
    try {
      // Create HTML content for PDF
      const htmlContent = generatePDFContent()

      // Check if we're on Safari or mobile
      const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent)
      const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)

      if (isSafari || isMobile) {
        // For Safari and mobile devices, create a downloadable HTML file
        const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' })
        const url = URL.createObjectURL(blob)

        // Create download link
        const downloadLink = document.createElement('a')
        downloadLink.href = url
        downloadLink.download = `receipt-${order?.receiptId}.html`
        downloadLink.style.display = 'none'

        // Add to DOM, click, and remove
        document.body.appendChild(downloadLink)
        downloadLink.click()
        document.body.removeChild(downloadLink)

        // Clean up
        setTimeout(() => URL.revokeObjectURL(url), 100)

        toast.success("Receipt downloaded successfully! Open the file to view or print.")
      } else {
        // For other browsers, open in new window
        const pdfWindow = window.open("", "_blank")
        if (pdfWindow) {
          pdfWindow.document.write(htmlContent)
          pdfWindow.document.close()
          toast.success("Receipt opened in new window!")
        } else {
          // Fallback to download if popup blocked
          const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const downloadLink = document.createElement('a')
          downloadLink.href = url
          downloadLink.download = `receipt-${order?.receiptId}.html`
          downloadLink.click()
          URL.revokeObjectURL(url)
          toast.success("Receipt downloaded successfully!")
        }
      }
    } catch (error) {
      console.error('Error generating PDF receipt:', error)
      toast.error("Failed to generate receipt. Please try again.")
    }
  }

  const sendToPrinter = () => {
    try {
      // Generate thermal receipt content for printing
      const thermalContent = generatePDFContent()

      // Open print window
      const printWindow = window.open("", "_blank")
      if (printWindow) {
        printWindow.document.write(thermalContent)
        printWindow.document.close()

        // Wait for content to load then print
        printWindow.onload = () => {
          setTimeout(() => {
            printWindow.print()
            toast.success("Sending to printer...")
          }, 500)
        }
      } else {
        toast.error("Please allow popups to print receipts")
      }
    } catch (error) {
      console.error('Error sending to printer:', error)
      toast.error("Failed to send to printer. Please try again.")
    }
  }

  const generatePDFContent = () => {
    return `<html>
          <head>
            <title>Receipt - ${order?.receiptId}</title>
            <style>
              @media print {
                @page {
                  size: A4;
                  margin: 20mm;
                }
              }

              body {
                font-family: 'Arial', sans-serif;
                margin: 0;
                padding: 20px;
                background: white;
                color: #333;
                line-height: 1.6;
              }

              .receipt {
                max-width: 600px;
                margin: 0 auto;
                background: white;
                border: 2px solid #e0e0e0;
                border-radius: 12px;
                overflow: hidden;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
              }

              .header {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 30px;
                text-align: center;
                position: relative;
              }

              .logo {
                width: 80px;
                height: 80px;
                margin: 0 auto 15px;
                border-radius: 12px;
                background: white;
                padding: 8px;
                display: block;
              }

              .company-name {
                font-size: 28px;
                font-weight: bold;
                margin-bottom: 8px;
                text-shadow: 0 2px 4px rgba(0,0,0,0.3);
              }

              .company-details {
                font-size: 14px;
                opacity: 0.95;
                margin-bottom: 5px;
              }

              .receipt-title {
                background: rgba(255,255,255,0.2);
                padding: 10px 20px;
                border-radius: 20px;
                display: inline-block;
                margin-top: 15px;
                font-weight: bold;
                font-size: 16px;
              }

              .content {
                padding: 30px;
              }

              .receipt-info {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 20px;
                margin-bottom: 25px;
                padding: 20px;
                background: #f8f9fa;
                border-radius: 8px;
                border-left: 4px solid #667eea;
              }

              .customer-info {
                margin-bottom: 25px;
                padding: 20px;
                background: #e3f2fd;
                border-radius: 8px;
                border-left: 4px solid #2196f3;
              }

              .items-section {
                margin-bottom: 25px;
              }

              .items-table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 15px;
                border-radius: 8px;
                overflow: hidden;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
              }

              .items-table th {
                background: #667eea;
                color: white;
                padding: 15px 12px;
                text-align: left;
                font-weight: bold;
                font-size: 14px;
              }

              .items-table td {
                padding: 12px;
                border-bottom: 1px solid #e0e0e0;
                background: white;
              }

              .items-table tr:nth-child(even) td {
                background: #f8f9fa;
              }

              .items-table td:nth-child(2),
              .items-table td:nth-child(3),
              .items-table td:nth-child(4),
              .items-table th:nth-child(2),
              .items-table th:nth-child(3),
              .items-table th:nth-child(4) {
                text-align: right;
              }

              .totals {
                background: #f8f9fa;
                padding: 20px;
                border-radius: 8px;
                border: 2px solid #e0e0e0;
                margin-bottom: 25px;
              }

              .total-row {
                display: flex;
                justify-content: space-between;
                margin-bottom: 10px;
                font-size: 16px;
              }

              .total-row.final {
                font-size: 24px;
                font-weight: bold;
                color: #2e7d32;
                border-top: 2px solid #2e7d32;
                padding-top: 15px;
                margin-top: 15px;
              }

              .payment-info {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 20px;
                margin-bottom: 25px;
                padding: 20px;
                background: #e8f5e8;
                border-radius: 8px;
                border-left: 4px solid #4caf50;
              }

              .staff-info {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 20px;
                margin-bottom: 25px;
                padding: 20px;
                background: #fff3e0;
                border-radius: 8px;
                border-left: 4px solid #ff9800;
              }

              .footer {
                text-align: center;
                padding: 25px;
                background: #f8f9fa;
                border-top: 2px solid #e0e0e0;
                font-size: 14px;
                color: #666;
              }

              .footer .thank-you {
                font-size: 20px;
                font-weight: bold;
                color: #667eea;
                margin-bottom: 10px;
              }

              .info-label {
                font-weight: bold;
                color: #555;
                margin-bottom: 5px;
              }

              .info-value {
                color: #333;
              }

              @media (max-width: 768px) {
                .receipt-info,
                .payment-info,
                .staff-info {
                  grid-template-columns: 1fr;
                  gap: 10px;
                }

                .items-table {
                  font-size: 12px;
                }

                .items-table th,
                .items-table td {
                  padding: 8px 6px;
                }
              }
            </style>
          </head>
          <body>
            <div class="receipt">
              <div class="header">
                <img class="logo" src="${defaultCompanyInfo.logo}" alt="${defaultCompanyInfo.name} Logo" />
                <div class="company-name">${defaultCompanyInfo.name}</div>
                <div class="company-details">${defaultCompanyInfo.address}</div>
                <div class="company-details">📞 ${defaultCompanyInfo.phone}</div>
                <div class="company-details">📧 ${defaultCompanyInfo.email}</div>
                <div class="receipt-title">RECEIPT #${order?.receiptId}</div>
              </div>

              <div class="content">
                <!-- Receipt Info -->
                <div class="receipt-info">
                  <div>
                    <div class="info-label">Receipt Number</div>
                    <div class="info-value">${order?.receiptId}</div>
                  </div>
                  <div>
                    <div class="info-label">Date & Time</div>
                    <div class="info-value">${new Date(order?.createdAt).toLocaleDateString()} ${new Date(order?.createdAt).toLocaleTimeString()}</div>
                  </div>
                </div>

                <!-- Customer Info -->
                <div class="customer-info">
                  <h3 style="margin: 0 0 15px 0; color: #2196f3;">Customer Information</h3>
                  <div class="info-label">Customer Name</div>
                  <div class="info-value" style="margin-bottom: 10px;">${order?.customerName}</div>
                  <div class="info-label">Phone Number</div>
                  <div class="info-value" style="margin-bottom: 10px;">${order?.customerPhone || 'Not provided'}</div>
                  <div class="info-label">Served By</div>
                  <div class="info-value">${order?.attendee?.fullName || currentUser?.fullName || 'N/A'}</div>
                </div>

                <!-- Items -->
                <div class="items-section">
                  <h3 style="margin: 0 0 15px 0; color: #667eea;">Order Items</h3>
                  <table class="items-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Qty</th>
                        <th>Price</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${(order.products || order.OrderItem || []).map(item => {
                        const product = item.product || item;
                        const quantity = item.quantity || product.quantity || 1;
                        const price = product.price || 0;
                        return `
                        <tr>
                          <td style="font-weight: 500;">${product.name}</td>
                          <td>${quantity}</td>
                          <td>₦${price.toLocaleString()}</td>
                          <td style="font-weight: 600;">₦${(price * quantity).toLocaleString()}</td>
                        </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>

                <!-- Totals -->
                <div class="totals">
                  <div class="total-row">
                    <span>Subtotal:</span>
                    <span>₦${order?.totalAmount.toLocaleString()}</span>
                  </div>
                  <div class="total-row final">
                    <span>TOTAL AMOUNT:</span>
                    <span>₦${order?.totalAmount.toLocaleString()}</span>
                  </div>
                </div>

                <!-- Payment Info -->
                <div class="payment-info">
                  <div>
                    <div class="info-label">Payment Status</div>
                    <div class="info-value">${order?.paymentStatus?.toUpperCase()}</div>
                    ${order?.paymentMethod ? `
                    <div class="info-label" style="margin-top: 10px;">Payment Method</div>
                    <div class="info-value">${order.paymentMethod}</div>
                    ` : ''}
                  </div>
                  <div>
                    <div class="info-label">Amount Paid</div>
                    <div class="info-value">₦${(order?.paidAmount || 0).toLocaleString()}</div>
                    ${(order?.balanceAmount || 0) > 0 ? `
                    <div class="info-label" style="margin-top: 10px;">Balance Due</div>
                    <div class="info-value" style="color: #d32f2f; font-weight: bold;">₦${(order?.balanceAmount || 0).toLocaleString()}</div>
                    ` : ''}
                  </div>
                </div>

                <!-- Staff Info -->
                <div class="staff-info">
                  <div>
                    <div class="info-label">Attendee</div>
                    <div class="info-value">${order?.attendee?.fullName || "N/A"}</div>
                    ${order?.receptionist ? `
                    <div class="info-label" style="margin-top: 10px;">Receptionist</div>
                    <div class="info-value">${order?.receptionist?.fullName}</div>
                    ` : ""}
                  </div>
                  <div>
                    ${order?.packager ? `
                    <div class="info-label">Packager</div>
                    <div class="info-value">${order?.packager?.fullName}</div>
                    ` : ""}
                    ${order?.storekeeper ? `
                    <div class="info-label" style="margin-top: 10px;">Storekeeper</div>
                    <div class="info-value">${order?.storekeeper?.fullName}</div>
                    ` : ""}
                  </div>
                </div>
              </div>

              <!-- Footer -->
              <div class="footer">
                <div class="thank-you">Thank You for Your Business!</div>
                <div style="margin-bottom: 10px;">Generated by: ${currentUser?.fullName || 'System'}</div>
                <div style="margin-bottom: 15px;">${new Date().toLocaleString()}</div>
                <div style="font-weight: bold;">${defaultCompanyInfo.name}</div>
                <div>${defaultCompanyInfo.website || ''}</div>
              </div>
            </div>

            <script>
              // Auto-print after loading
              window.onload = function() {
                setTimeout(function() {
                  window.print();
                }, 500);
              }
            </script>
          </body>
        </html>
      `
  }

  const printReceipt = () => {
    const printWindow = window.open("", "_blank")
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Receipt - ${order?.receiptId}</title>
            <style>
              /* Thermal Printer Styles - 58mm width */
              @media print {
                @page {
                  size: 58mm auto;
                  margin: 0;
                }
              }

              body {
                font-family: 'Courier New', monospace;
                font-size: 11px;
                line-height: 1.2;
                margin: 0;
                padding: 0;
                background: white;
                color: black;
                display: flex;
                justify-content: center;
                align-items: flex-start;
                min-height: 100vh;
              }

              .receipt {
                width: 54mm;
                max-width: 54mm;
                margin: 0 auto;
                padding: 2mm;
                box-sizing: border-box;
              }

              .logo {
                display: block;
                margin: 0 auto 2mm auto;
                max-width: 40mm;
                height: auto;
                max-height: 15mm;
              }

              .center {
                text-align: center;
              }

              .bold {
                font-weight: bold;
              }

              .large {
                font-size: 14px;
                font-weight: bold;
              }

              .separator {
                border-top: 1px dashed black;
                margin: 3px 0;
                width: 100%;
              }
              .row {
                display: flex;
                justify-content: space-between;
                margin: 1px 0;
              }

              .item-line {
                margin: 1px 0;
              }

              .total-line {
                border-top: 1px dashed black;
                margin-top: 3px;
                padding-top: 2px;
              }

              .double-line {
                border-top: 2px solid black;
                margin-top: 3px;
                padding-top: 2px;
              }

              /* Hide elements that don't work well in thermal printing */
              .no-print {
                display: none;
              }
            </style>
          </head>
          <body>
            <div class="receipt">
              <!-- Header with Logo -->
              <div class="center">
                <img src="${defaultCompanyInfo.logo}" alt="Logo" class="logo" />
              </div>
              <div class="center large">
                ${defaultCompanyInfo.name.toUpperCase()}
              </div>
              <div class="center">
                ${defaultCompanyInfo.address}
              </div>
              <div class="center">
                Tel: ${defaultCompanyInfo.phone}
              </div>
              <div class="center">
                ${defaultCompanyInfo.email}
              </div>

              <div class="separator"></div>

              <!-- Receipt Info -->
              <div class="center bold">
                RECEIPT
              </div>
              <div class="row">
                <span>Receipt #:</span>
                <span>${order?.receiptId}</span>
              </div>
              <div class="row">
                <span>Date:</span>
                <span>${new Date(order?.createdAt).toLocaleDateString()}</span>
              </div>
              <div class="row">
                <span>Time:</span>
                <span>${new Date(order?.createdAt).toLocaleTimeString()}</span>
              </div>

              <div class="separator"></div>

              <!-- Customer Info -->
              <div class="bold">CUSTOMER:</div>
              <div>${order?.customerName}</div>
              <div>${order?.customerPhone || 'No phone'}</div>
              <div>Served by: ${order?.attendee?.fullName || currentUser?.fullName || 'N/A'}</div>

              <div class="separator"></div>

              <!-- Items -->
              <div class="bold">ITEMS:</div>
              ${(order.products || order.OrderItem || []).map(item => {
                const product = item.product || item;
                const quantity = item.quantity || product.quantity || 1;
                const price = product.price || 0;
                return `
                <div class="item-line">
                  <div>${product.name}</div>
                  <div class="row">
                    <span>${quantity} x ₦${price.toLocaleString()}</span>
                    <span>₦${(price * quantity).toLocaleString()}</span>
                  </div>
                </div>
                `;
              }).join('')}

              <div class="separator"></div>

              <!-- Totals -->
              <div class="row total-line bold">
                <span>TOTAL:</span>
                <span>₦${order?.totalAmount.toLocaleString()}</span>
              </div>

              <!-- Payment Status -->
              <div class="separator"></div>
              <div class="bold">PAYMENT:</div>
              <div class="row">
                <span>Status:</span>
                <span>${order?.paymentStatus?.toUpperCase()}</span>
              </div>
              ${order?.paymentMethod ? `
              <div class="row">
                <span>Method:</span>
                <span>${order.paymentMethod}</span>
              </div>` : ''}
              <div class="row">
                <span>Paid:</span>
                <span>₦${(order?.paidAmount || 0).toLocaleString()}</span>
              </div>
              ${(order?.balanceAmount || 0) > 0 ? `
              <div class="row">
                <span>Balance:</span>
                <span>₦${(order?.balanceAmount || 0).toLocaleString()}</span>
              </div>` : ''}

              <div class="separator"></div>

              <!-- Staff Info -->
              <div class="bold">STAFF:</div>
              <div>Attendee: ${order?.attendee?.fullName || "N/A"}</div>
              ${order?.receptionist ? `<div>Receptionist: ${order?.receptionist?.fullName}</div>` : ""}
              ${order?.packager ? `<div>Packager: ${order?.packager?.fullName}</div>` : ""}
              ${order?.storekeeper ? `<div>Storekeeper: ${order?.storekeeper?.fullName}</div>` : ""}

              <div class="separator"></div>

              <!-- Footer -->
              <div class="center">
                <div class="bold">THANK YOU!</div>
                <div>Generated by: ${currentUser?.fullName || 'System'}</div>
                <div>${new Date().toLocaleString()}</div>
              </div>

              <div class="separator"></div>
              <div class="center">
                Thank you for choosing
              </div>
              <div class="center">
                Just Homes Interior Designs!
              </div>
              <div class="center">
                info@justhomes.com
              </div>
            </div>
          </body>
        </html>
      `)
      printWindow.document.close()
      printWindow.print()
    }
  }

  const shareReceipt = () => {
    if (navigator.share) {
      navigator.share({
        title: `Receipt ${order?.receiptId}`,
        text: `Receipt for ${order?.customerName} - Total: ₦${order?.totalAmount.toLocaleString()}`,
        url: window.location.href,
      })
    } else {
      navigator.clipboard.writeText(
        `Receipt ${order?.receiptId} - Customer: ${order?.customerName} - Total: ₦${order?.totalAmount.toLocaleString()}`,
      )
      toast.success("Receipt details copied to clipboard!")
    }
  }

  const getStatusColor = (status: Order["status"]) => {
    switch (status) {
      case "pending_payment":
        return "bg-yellow-100 text-yellow-800"
      case "paid":
        return "bg-blue-100 text-blue-800"
      case "assigned_packager":
        return "bg-purple-100 text-purple-800"
      case "packaged":
        return "bg-orange-100 text-orange-800"
      case "picked_up":
        return "bg-green-100 text-green-800"
      case "delivered":
        return "bg-emerald-100 text-emerald-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <FileText className="h-4 w-4 mr-2" />
            {title}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Receipt - {order?.receiptId}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Receipt Header */}
          <div className="text-center space-y-2">
         <img src={logo} alt="Logo" className="mx-auto mt-4 h-20 w-23" />
            <h2 className="text-2xl font-bold text-blue-600">Just Homes Interior Designs</h2>
            <p className="text-gray-600">Smart Retail Management System</p>
            <div className="text-lg font-semibold">Receipt: {order.receiptId}</div>
            <Badge className={getStatusColor(order?.status)}>{order.status.replace("_", " ").toUpperCase()}</Badge>
          </div>

          <Separator />

          {/* Customer Information */}
          <div className="space-y-2">
            <h3 className="font-semibold text-lg">Customer Information</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Name:</span>
                <p className="font-medium">{order?.customerName}</p>
              </div>
              {order?.customerPhone && (
                <div>
                  <span className="text-gray-600">Phone:</span>
                  <p className="font-medium">{order.customerPhone}</p>
                </div>
              )}
              <div>
                <span className="text-gray-600">Date:</span>
                <p className="font-medium">
                  {new Date(order.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div>
                <span className="text-gray-600">Time:</span>
                <p className="font-medium">
                  {new Date(order.createdAt).toLocaleTimeString()}
                </p>
              </div>

            </div>
          </div>

          <Separator />

          {/* Products */}
          <div className="space-y-3">
            <h3 className="font-semibold text-lg">Products</h3>
            <div className="space-y-2">
              {(order.OrderItem || order.products || []).map((item, index) => {
                const product = item.product || item;
                const quantity = item.quantity || product.quantity || 1;
                const price = product.price || 0;
                return (
                  <div key={product.id || index} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium">{product?.name}</div>
                      <div className="text-sm text-gray-600">
                        ₦{price.toLocaleString()} each
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-medium">x{quantity}</div>
                      <div className="font-semibold text-green-600">
                        ₦{(price * quantity).toLocaleString()}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Total */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xl font-bold">
              <span>Total Amount:</span>
              <span className="text-green-600">₦{order.totalAmount.toLocaleString()}</span>
            </div>
            {order?.paymentMethod && (
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600">Payment Method:</span>
                <Badge variant="outline">{order?.paymentMethod.replace("_", " ").toUpperCase()}</Badge>
              </div>
            )}
          </div>

          <Separator />

          {/* Staff Information */}
          <div className="space-y-2">
            <h3 className="font-semibold text-lg">Staff Information</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Attendee:</span>
                <p className="font-medium">{order.attendee?.fullName || "Online"}</p>
              </div>
              {order?.receptionist && (
                <div>
                  <span className="text-gray-600">Receptionist:</span>
                  <p className="font-medium">{order?.receptionist.fullName}</p>
                </div>
              )}
              {order?.packager && (
                <div>
                  <span className="text-gray-600">Packager:</span>
                  <p className="font-medium">{order?.packager.fullName}</p>
                </div>
              )}
              {order?.storekeeper && (
                <div>
                  <span className="text-gray-600">Storekeeper:</span>
                  <p className="font-medium">{order?.storekeeper.fullName}</p>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Actions */}
          <div className="flex gap-2 justify-end">
            <Button onClick={shareReceipt} variant="outline" size="sm">
              <Share className="h-4 w-4 mr-2" />
              Share
            </Button>
            <Button onClick={printReceipt} variant="outline" size="sm">
              <Print className="h-4 w-4 mr-2" />
              Print
            </Button>
            <Button onClick={() => setShowDownloadDialog(true)} size="sm">
              <Download className="h-4 w-4 mr-2" />
              Download Receipt
            </Button>
          </div>

          <div className="text-center text-sm text-gray-500 pt-4">
            Thank you for choosing Just Homes Interior Designs!
            <br />
            For inquiries, contact us at info@justhomes.com
          </div>
        </div>
      </DialogContent>

      {/* Download Options Dialog */}
      <Dialog open={showDownloadDialog} onOpenChange={setShowDownloadDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Download className="h-5 w-5" />
              Receipt Options
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Choose how you'd like to get your receipt:
            </p>

            <div className="grid grid-cols-1 gap-3">
              {/* Download PDF Option */}
              <Button
                onClick={() => {
                  generatePDFReceipt()
                  setShowDownloadDialog(false)
                }}
                variant="outline"
                className="h-auto p-4 text-left justify-start"
              >
                <div className="flex items-start gap-3">
                  <div className="bg-green-100 p-2 rounded-lg">
                    <Download className="h-5 w-5 text-green-600" />
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">Download PDF</div>
                    <div className="text-sm text-muted-foreground">
                      Save receipt to your device with professional design
                    </div>
                    <div className="text-xs text-green-600 mt-1">
                      Best for: Saving, emailing, mobile devices
                    </div>
                  </div>
                </div>
              </Button>

              {/* Send to Printer Option */}
              <Button
                onClick={() => {
                  sendToPrinter()
                  setShowDownloadDialog(false)
                }}
                variant="outline"
                className="h-auto p-4 text-left justify-start"
              >
                <div className="flex items-start gap-3">
                  <div className="bg-blue-100 p-2 rounded-lg">
                    <Print className="h-5 w-5 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">Send to Printer</div>
                    <div className="text-sm text-muted-foreground">
                      Print receipt directly to your printer
                    </div>
                    <div className="text-xs text-blue-600 mt-1">
                      Best for: Immediate printing, thermal printers
                    </div>
                  </div>
                </div>
              </Button>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => setShowDownloadDialog(false)}
                size="sm"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}

export default ReceiptGenerator
