## To validate the template : 
aws cloudformation validate-template \
    --template-body file://template.yaml

## To execute template.yaml file : 

 aws cloudformation deploy \
    --template-file template.yaml \
    --stack-name <your-stack-name> \
    --capabilities CAPABILITY_NAMED_IAM

## To know the reason of failure or status of stack creation : 

aws cloudformation describe-stack-events \
  --stack-name <your-stack-name>